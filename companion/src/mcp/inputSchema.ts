import { InputValidationError } from '../schemas/validation.js';

const JOINT_IDS = [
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
] as const;

const EFFECTOR_IDS = [
  'leftHand',
  'rightHand',
  'leftFoot',
  'rightFoot',
] as const;

const TEMPLATE_IDS = ['standing', 'clark', 'running', 'shiko'] as const;

const numberSchema = { type: 'number' } as const;
const characterSideDescription =
  "Anatomical character side: 'left' appears on screen-right and 'right' appears on screen-left in the front-facing canvas.";

const poseCommandSchema = {
  oneOf: [
    {
      type: 'object',
      properties: {
        type: { type: 'string', const: 'translateTorso' },
        dx: numberSchema,
        dy: numberSchema,
      },
      required: ['type', 'dx', 'dy'],
      additionalProperties: false,
    },
    {
      type: 'object',
      properties: {
        type: { type: 'string', const: 'rotateTorso' },
        deltaRadians: numberSchema,
      },
      required: ['type', 'deltaRadians'],
      additionalProperties: false,
    },
    {
      type: 'object',
      properties: {
        type: { type: 'string', const: 'rotateJoint' },
        joint: {
          type: 'string',
          enum: JOINT_IDS,
          description: characterSideDescription,
        },
        deltaRadians: numberSchema,
      },
      required: ['type', 'joint', 'deltaRadians'],
      additionalProperties: false,
    },
    {
      type: 'object',
      properties: {
        type: { type: 'string', const: 'setJoint' },
        joint: {
          type: 'string',
          enum: JOINT_IDS,
          description: characterSideDescription,
        },
        radians: numberSchema,
      },
      required: ['type', 'joint', 'radians'],
      additionalProperties: false,
    },
    {
      type: 'object',
      properties: {
        type: { type: 'string', const: 'moveEffector' },
        effector: {
          type: 'string',
          enum: EFFECTOR_IDS,
          description: characterSideDescription,
        },
        target: {
          type: 'object',
          properties: {
            x: numberSchema,
            y: numberSchema,
          },
          required: ['x', 'y'],
          additionalProperties: false,
        },
      },
      required: ['type', 'effector', 'target'],
      additionalProperties: false,
    },
    {
      type: 'object',
      properties: {
        type: { type: 'string', const: 'applyTemplate' },
        templateId: { type: 'string', enum: TEMPLATE_IDS },
      },
      required: ['type', 'templateId'],
      additionalProperties: false,
    },
  ],
} as const;

export const SUBMIT_POSE_CANDIDATES_INPUT_SCHEMA = {
  type: 'object',
  properties: {
    requestId: { type: 'string', minLength: 1 },
    candidates: {
      type: 'array',
      minItems: 3,
      maxItems: 3,
      items: {
        type: 'object',
        properties: {
          label: {
            type: 'string',
            minLength: 1,
            maxLength: 80,
            pattern: '\\S',
          },
          description: {
            type: 'string',
            minLength: 1,
            maxLength: 500,
            pattern: '\\S',
          },
          commands: {
            type: 'array',
            minItems: 1,
            maxItems: 32,
            items: poseCommandSchema,
          },
          confidence: {
            type: 'number',
            minimum: 0,
            maximum: 1,
          },
        },
        required: ['label', 'description', 'commands'],
        additionalProperties: false,
      },
    },
  },
  required: ['requestId', 'candidates'],
  additionalProperties: false,
} as const;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function fail(path: string, message: string): never {
  throw new InputValidationError(`${path}: ${message}`);
}

function assertRecord(
  value: unknown,
  path: string,
): asserts value is Record<string, unknown> {
  if (!isRecord(value)) fail(path, 'must be an object.');
}

function assertOnly(
  value: Record<string, unknown>,
  allowed: readonly string[],
  path: string,
): void {
  const unexpected = Object.keys(value).find((key) => !allowed.includes(key));
  if (unexpected !== undefined)
    fail(`${path}.${unexpected}`, 'is not allowed.');
}

function assertRequired(
  value: Record<string, unknown>,
  required: readonly string[],
  path: string,
): void {
  const missing = required.find((key) => !(key in value));
  if (missing !== undefined) fail(`${path}.${missing}`, 'is required.');
}

function assertFiniteNumber(
  value: unknown,
  path: string,
): asserts value is number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    fail(path, 'must be a finite number.');
  }
}

function assertEnum(
  value: unknown,
  allowed: readonly string[],
  path: string,
): void {
  if (typeof value !== 'string' || !allowed.includes(value)) {
    fail(path, `must be one of: ${allowed.join(', ')}.`);
  }
}

function assertCommand(value: unknown, path: string): void {
  assertRecord(value, path);
  if (!('type' in value)) fail(`${path}.type`, 'is required.');
  if (typeof value.type !== 'string') fail(`${path}.type`, 'must be a string.');

  switch (value.type) {
    case 'translateTorso':
      assertOnly(value, ['type', 'dx', 'dy'], path);
      assertRequired(value, ['type', 'dx', 'dy'], path);
      assertFiniteNumber(value.dx, `${path}.dx`);
      assertFiniteNumber(value.dy, `${path}.dy`);
      return;
    case 'rotateTorso':
      assertOnly(value, ['type', 'deltaRadians'], path);
      assertRequired(value, ['type', 'deltaRadians'], path);
      assertFiniteNumber(value.deltaRadians, `${path}.deltaRadians`);
      return;
    case 'rotateJoint':
      assertOnly(value, ['type', 'joint', 'deltaRadians'], path);
      assertRequired(value, ['type', 'joint', 'deltaRadians'], path);
      assertEnum(value.joint, JOINT_IDS, `${path}.joint`);
      assertFiniteNumber(value.deltaRadians, `${path}.deltaRadians`);
      return;
    case 'setJoint':
      assertOnly(value, ['type', 'joint', 'radians'], path);
      assertRequired(value, ['type', 'joint', 'radians'], path);
      assertEnum(value.joint, JOINT_IDS, `${path}.joint`);
      assertFiniteNumber(value.radians, `${path}.radians`);
      return;
    case 'moveEffector':
      assertOnly(value, ['type', 'effector', 'target'], path);
      assertRequired(value, ['type', 'effector', 'target'], path);
      assertEnum(value.effector, EFFECTOR_IDS, `${path}.effector`);
      assertRecord(value.target, `${path}.target`);
      assertOnly(value.target, ['x', 'y'], `${path}.target`);
      assertRequired(value.target, ['x', 'y'], `${path}.target`);
      assertFiniteNumber(value.target.x, `${path}.target.x`);
      assertFiniteNumber(value.target.y, `${path}.target.y`);
      return;
    case 'applyTemplate':
      assertOnly(value, ['type', 'templateId'], path);
      assertRequired(value, ['type', 'templateId'], path);
      assertEnum(value.templateId, TEMPLATE_IDS, `${path}.templateId`);
      return;
    default:
      fail(
        `${path}.type`,
        `must be one of: ${poseCommandSchema.oneOf
          .map((variant) => variant.properties.type.const)
          .join(', ')}.`,
      );
  }
}

export function assertSubmittedCandidates(
  value: unknown,
  path = 'candidates',
): void {
  if (!Array.isArray(value)) fail(path, 'must be an array.');
  if (value.length !== 3) fail(path, 'must contain exactly 3 candidates.');

  value.forEach((candidate, candidateIndex) => {
    const candidatePath = `${path}[${candidateIndex}]`;
    assertRecord(candidate, candidatePath);
    assertOnly(
      candidate,
      ['label', 'description', 'commands', 'confidence'],
      candidatePath,
    );
    assertRequired(
      candidate,
      ['label', 'description', 'commands'],
      candidatePath,
    );

    if (
      typeof candidate.label !== 'string' ||
      candidate.label.trim().length === 0 ||
      candidate.label.length > 80
    ) {
      fail(
        `${candidatePath}.label`,
        'must be a non-blank string of at most 80 characters.',
      );
    }
    if (
      typeof candidate.description !== 'string' ||
      candidate.description.trim().length === 0 ||
      candidate.description.length > 500
    ) {
      fail(
        `${candidatePath}.description`,
        'must be a non-blank string of at most 500 characters.',
      );
    }
    if (!Array.isArray(candidate.commands)) {
      fail(`${candidatePath}.commands`, 'must be an array.');
    }
    if (candidate.commands.length < 1 || candidate.commands.length > 32) {
      fail(`${candidatePath}.commands`, 'must contain 1 to 32 commands.');
    }
    candidate.commands.forEach((command, commandIndex) =>
      assertCommand(command, `${candidatePath}.commands[${commandIndex}]`),
    );

    if (candidate.confidence !== undefined) {
      const confidence = candidate.confidence;
      assertFiniteNumber(confidence, `${candidatePath}.confidence`);
      if (confidence < 0 || confidence > 1) {
        fail(`${candidatePath}.confidence`, 'must be between 0 and 1.');
      }
    }
  });
}

export function assertSubmitPoseCandidatesArguments(
  value: Record<string, unknown>,
): asserts value is Record<string, unknown> & {
  requestId: string;
  candidates: unknown;
} {
  assertOnly(value, ['requestId', 'candidates'], 'arguments');
  assertRequired(value, ['requestId', 'candidates'], 'arguments');
  if (typeof value.requestId !== 'string' || value.requestId.length === 0) {
    fail('requestId', 'must be a non-empty string.');
  }
  assertSubmittedCandidates(value.candidates);
}
