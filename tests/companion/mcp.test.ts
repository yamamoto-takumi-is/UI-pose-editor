import type {
  CommandResult,
  PoseCommand,
  PoseState,
} from '../../src/contracts';
import { createPoseMcpTools } from '../../companion/src/mcp/tools';
import { handleMcpRequest } from '../../companion/src/mcp/protocol';
import { assertSubmittedCandidates } from '../../companion/src/mcp/inputSchema';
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
  it('publishes the complete three-candidate PoseCommand input schema', () => {
    const { tools } = setup();
    const response = handleMcpRequest(
      { jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} },
      tools,
    ) as {
      result: {
        tools: Array<{
          name: string;
          inputSchema: {
            properties: {
              candidates: {
                minItems: number;
                maxItems: number;
                items: {
                  required: readonly string[];
                  additionalProperties: boolean;
                  properties: {
                    commands: {
                      minItems: number;
                      maxItems: number;
                      items: {
                        oneOf: Array<{
                          required: readonly string[];
                          additionalProperties: boolean;
                          properties: { type: { const: string } };
                        }>;
                      };
                    };
                  };
                };
              };
            };
          };
        }>;
      };
    };
    const schema = response.result.tools.find(
      (tool) => tool.name === 'submit_pose_candidates',
    )?.inputSchema;
    expect(schema?.properties.candidates).toMatchObject({
      minItems: 3,
      maxItems: 3,
      items: {
        required: ['label', 'description', 'commands'],
        additionalProperties: false,
        properties: {
          commands: { minItems: 1, maxItems: 32 },
        },
      },
    });
    const variants =
      schema?.properties.candidates.items.properties.commands.items.oneOf;
    expect(variants?.map((variant) => variant.properties.type.const)).toEqual([
      'translateTorso',
      'rotateTorso',
      'rotateJoint',
      'setJoint',
      'moveEffector',
      'applyTemplate',
    ]);
    expect(
      variants?.every(
        (variant) =>
          variant.additionalProperties === false &&
          variant.required.includes('type'),
      ),
    ).toBe(true);
    expect(variants?.map((variant) => variant.required)).toEqual([
      ['type', 'dx', 'dy'],
      ['type', 'deltaRadians'],
      ['type', 'joint', 'deltaRadians'],
      ['type', 'joint', 'radians'],
      ['type', 'effector', 'target'],
      ['type', 'templateId'],
    ]);
    expect(variants?.[2]).toMatchObject({
      properties: {
        joint: {
          type: 'string',
          enum: [
            'neck',
            'waist',
            'leftShoulder',
            'leftElbow',
            'rightShoulder',
            'rightElbow',
            'leftHip',
            'leftKnee',
            'rightHip',
            'rightKnee',
          ],
        },
      },
    });
    expect(variants?.[4]).toMatchObject({
      properties: {
        effector: {
          type: 'string',
          enum: ['leftHand', 'rightHand', 'leftFoot', 'rightFoot'],
        },
        target: {
          required: ['x', 'y'],
          additionalProperties: false,
        },
      },
    });
    expect(JSON.stringify(schema)).toContain(
      "'left' appears on screen-right and 'right' appears on screen-left",
    );
    expect(variants?.[5]).toMatchObject({
      properties: {
        templateId: {
          type: 'string',
          enum: ['standing', 'clark', 'running', 'shiko'],
        },
      },
    });
  });

  it('accepts all six public PoseCommand variants at the MCP boundary', () => {
    expect(() =>
      assertSubmittedCandidates([
        {
          label: 'Torso',
          description: 'Translate and rotate the torso.',
          commands: [
            { type: 'translateTorso', dx: 10, dy: -5 },
            { type: 'rotateTorso', deltaRadians: 0.1 },
          ],
        },
        {
          label: 'Joints',
          description: 'Rotate and set public joints.',
          commands: [
            {
              type: 'rotateJoint',
              joint: 'leftShoulder',
              deltaRadians: 0.2,
            },
            { type: 'setJoint', joint: 'leftElbow', radians: -0.4 },
          ],
        },
        {
          label: 'Effector and template',
          description: 'Move an effector and apply a public template.',
          commands: [
            {
              type: 'moveEffector',
              effector: 'leftHand',
              target: { x: 320, y: 180 },
            },
            { type: 'applyTemplate', templateId: 'clark' },
          ],
          confidence: 0.7,
        },
      ]),
    ).not.toThrow();
  });

  it('returns a field path when MCP candidate validation fails', () => {
    const { tools } = setup();
    const candidates = threeCandidates();
    candidates[0] = {
      ...candidates[0],
      commands: [{ type: 'setJoint', joint: 'thirdArm', radians: 1 }],
    };
    const response = handleMcpRequest(
      {
        jsonrpc: '2.0',
        id: 2,
        method: 'tools/call',
        params: {
          name: 'submit_pose_candidates',
          arguments: { requestId: 'request-1', candidates },
        },
      },
      tools,
    ) as { error: { code: number; message: string } };
    expect(response.error).toMatchObject({
      code: -32602,
      message: expect.stringContaining(
        'candidates[0].commands[0].joint:',
      ) as unknown as string,
    });
  });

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
    ).toThrow('candidates: must produce three different poses.');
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
