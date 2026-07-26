import type {
  CommandResult,
  PoseCommand,
  PoseState,
} from '../../src/contracts';
import { createPoseMcpTools } from '../../companion/src/mcp/tools';
import { InputValidationError } from '../../companion/src/schemas/validation';
import { PoseRequestStore } from '../../companion/src/store/requestStore';
import { standingPoseFixture } from '../fixtures/standingPose';

const core = {
  validatePose(value: unknown) {
    return value === standingPoseFixture
      ? ({ ok: true, pose: standingPoseFixture } as const)
      : ({ ok: false, errors: ['invalid'] } as const);
  },
  applyPoseCommands(
    pose: PoseState,
    commands: readonly PoseCommand[],
  ): CommandResult {
    const first = commands[0];
    if (!first || first.type !== 'setJoint') {
      return { ok: false, errors: ['unsupported in fake'] };
    }
    return {
      ok: true,
      pose: {
        ...pose,
        joints: { ...pose.joints, [first.joint]: first.radians },
      },
      violations: [],
    };
  },
};

function setup() {
  const store = new PoseRequestStore();
  store.create({
    requestId: 'request-1',
    prompt: '右腕を上げて',
    currentPose: standingPoseFixture,
    previousAcceptedIntent: '腕を上げて',
  });
  return { store, tools: createPoseMcpTools(store, core) };
}

describe('restricted pose MCP tools', () => {
  it('exposes only request fields and turns commands into final candidates', () => {
    const { tools } = setup();
    expect(tools.getPoseRequest('request-1')).toEqual({
      requestId: 'request-1',
      prompt: '右腕を上げて',
      currentPose: standingPoseFixture,
      previousAcceptedIntent: '腕を上げて',
    });

    const candidates = tools.submitPoseCandidates('request-1', [
      {
        label: '高く',
        description: '右肩を上げます',
        commands: [{ type: 'setJoint', joint: 'rightShoulder', radians: -1.2 }],
      },
    ]);

    expect(candidates[0]).toMatchObject({
      source: 'llm',
      changedParts: ['rightShoulder'],
      pose: { joints: { rightShoulder: -1.2 } },
    });
  });

  it.each([
    [
      'unknown joint',
      [
        {
          label: 'bad',
          description: '',
          commands: [{ type: 'setJoint', joint: 'thirdArm', radians: 1 }],
        },
      ],
    ],
    [
      'non-finite value',
      [
        {
          label: 'bad',
          description: '',
          commands: [
            { type: 'setJoint', joint: 'rightShoulder', radians: NaN },
          ],
        },
      ],
    ],
    [
      'arbitrary code field',
      [
        {
          label: 'bad',
          description: '',
          code: 'process.exit()',
          commands: [{ type: 'setJoint', joint: 'rightShoulder', radians: 1 }],
        },
      ],
    ],
    [
      'four candidates',
      Array.from({ length: 4 }, () => ({
        label: 'bad',
        description: '',
        commands: [{ type: 'setJoint', joint: 'rightShoulder', radians: 1 }],
      })),
    ],
  ])('rejects %s', (_name, candidates) => {
    const { tools } = setup();
    expect(() => tools.submitPoseCandidates('request-1', candidates)).toThrow(
      InputValidationError,
    );
  });

  it('uses the public pose core to validate and apply commands', () => {
    const store = new PoseRequestStore();
    store.create({
      requestId: 'core-request',
      prompt: '右腕を少し上げて',
      currentPose: standingPoseFixture,
    });
    const tools = createPoseMcpTools(store);
    const [candidate] = tools.submitPoseCandidates('core-request', [
      {
        label: '少し上げる',
        description: '現在姿勢から右肩だけを変更',
        commands: [{ type: 'setJoint', joint: 'rightShoulder', radians: -0.5 }],
      },
    ]);
    expect(candidate.pose.joints.rightShoulder).toBe(-0.5);
  });
});
