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

function threeCandidates(
  overrides: Record<string, unknown> = {},
): Array<Record<string, unknown>> {
  return Array.from({ length: 3 }, (_, index) => ({
    label: `候補${index + 1}`,
    description: `右肩の上げ方${index + 1}`,
    commands: [
      {
        type: 'setJoint',
        joint: 'rightShoulder',
        radians: -0.8 - index * 0.2,
      },
    ],
    ...overrides,
  }));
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

    const candidates = tools.submitPoseCandidates(
      'request-1',
      threeCandidates(),
    );

    expect(candidates[0]).toMatchObject({
      source: 'llm',
      changedParts: ['rightShoulder'],
      pose: { joints: { rightShoulder: -0.8 } },
    });
  });

  it.each([
    [
      'one candidate',
      [
        {
          label: 'bad',
          description: '',
          commands: [{ type: 'setJoint', joint: 'rightShoulder', radians: 1 }],
        },
      ],
    ],
    [
      'unknown joint',
      threeCandidates({
        commands: [{ type: 'setJoint', joint: 'thirdArm', radians: 1 }],
      }),
    ],
    [
      'non-finite value',
      threeCandidates({
        commands: [{ type: 'setJoint', joint: 'rightShoulder', radians: NaN }],
      }),
    ],
    ['arbitrary code field', threeCandidates({ code: 'process.exit()' })],
    ['missing difference explanation', threeCandidates({ description: '   ' })],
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

  it('rejects candidates that resolve to duplicate poses', () => {
    const { tools } = setup();
    expect(() =>
      tools.submitPoseCandidates(
        'request-1',
        threeCandidates({
          commands: [
            { type: 'setJoint', joint: 'rightShoulder', radians: -0.5 },
          ],
        }),
      ),
    ).toThrow('Candidates must produce three different poses.');
  });

  it('uses the public pose core to validate and apply commands', () => {
    const store = new PoseRequestStore();
    store.create({
      requestId: 'core-request',
      prompt: '右腕を少し上げて',
      currentPose: standingPoseFixture,
    });
    const tools = createPoseMcpTools(store);
    const [candidate] = tools.submitPoseCandidates(
      'core-request',
      [-0.5, -0.7, -0.9].map((radians, index) => ({
        label: `候補${index + 1}`,
        description: `右肩の角度を${index + 1}段階目に変更`,
        commands: [{ type: 'setJoint', joint: 'rightShoulder', radians }],
      })),
    );
    expect(candidate.pose.joints.rightShoulder).toBe(-0.5);
  });
});
