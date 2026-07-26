import type {
  BodyPartId,
  JointId,
  PoseCommand,
  PoseGenerationRequest,
} from '../../../src/contracts/index.js';

export const MAX_JSON_BYTES = 64 * 1024;
export const MAX_PROMPT_LENGTH = 500;

const joints = new Set<JointId>([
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
]);
const effectors = new Set(['leftHand', 'rightHand', 'leftFoot', 'rightFoot']);
const templateIds = new Set(['standing', 'clark', 'running', 'shiko']);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const finite = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);
const hasOnly = (value: Record<string, unknown>, keys: readonly string[]) =>
  Object.keys(value).every((key) => keys.includes(key));

export class InputValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InputValidationError';
  }
}

export function parseGenerationRequest(value: unknown): PoseGenerationRequest {
  if (
    !isRecord(value) ||
    !hasOnly(value, [
      'requestId',
      'prompt',
      'currentPose',
      'previousAcceptedIntent',
    ]) ||
    typeof value.requestId !== 'string' ||
    !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(value.requestId) ||
    typeof value.prompt !== 'string' ||
    value.prompt.trim().length === 0 ||
    value.prompt.length > MAX_PROMPT_LENGTH ||
    (value.previousAcceptedIntent !== undefined &&
      (typeof value.previousAcceptedIntent !== 'string' ||
        value.previousAcceptedIntent.length > MAX_PROMPT_LENGTH))
  ) {
    throw new InputValidationError('Invalid pose generation request.');
  }
  // The core is the authoritative pose validator; this boundary still rejects
  // the dangerous non-finite values JSON can be constructed with in tests.
  rejectNonFinite(value.currentPose, 'currentPose');
  return value as unknown as PoseGenerationRequest;
}

function rejectNonFinite(value: unknown, path: string): void {
  if (typeof value === 'number' && !Number.isFinite(value)) {
    throw new InputValidationError(`${path} must contain finite numbers.`);
  }
  if (Array.isArray(value)) {
    value.forEach((entry, index) =>
      rejectNonFinite(entry, `${path}[${index}]`),
    );
  } else if (isRecord(value)) {
    for (const [key, entry] of Object.entries(value)) {
      rejectNonFinite(entry, `${path}.${key}`);
    }
  }
}

export interface SubmittedCandidate {
  label: string;
  description: string;
  commands: readonly PoseCommand[];
  confidence?: number;
}

function parseCommand(value: unknown): PoseCommand {
  if (!isRecord(value) || typeof value.type !== 'string') {
    throw new InputValidationError('Each command must be an object.');
  }
  switch (value.type) {
    case 'translateTorso':
      if (
        !hasOnly(value, ['type', 'dx', 'dy']) ||
        !finite(value.dx) ||
        !finite(value.dy)
      )
        break;
      return value as unknown as PoseCommand;
    case 'rotateTorso':
      if (
        !hasOnly(value, ['type', 'deltaRadians']) ||
        !finite(value.deltaRadians)
      )
        break;
      return value as unknown as PoseCommand;
    case 'rotateJoint':
      if (
        !hasOnly(value, ['type', 'joint', 'deltaRadians']) ||
        !joints.has(value.joint as JointId) ||
        !finite(value.deltaRadians)
      )
        break;
      return value as unknown as PoseCommand;
    case 'setJoint':
      if (
        !hasOnly(value, ['type', 'joint', 'radians']) ||
        !joints.has(value.joint as JointId) ||
        !finite(value.radians)
      )
        break;
      return value as unknown as PoseCommand;
    case 'moveEffector': {
      const target = value.target;
      if (
        !hasOnly(value, ['type', 'effector', 'target']) ||
        !effectors.has(value.effector as string) ||
        !isRecord(target) ||
        !hasOnly(target, ['x', 'y']) ||
        !finite(target.x) ||
        !finite(target.y)
      )
        break;
      return value as unknown as PoseCommand;
    }
    case 'applyTemplate':
      if (
        !hasOnly(value, ['type', 'templateId']) ||
        !templateIds.has(value.templateId as string)
      )
        break;
      return value as unknown as PoseCommand;
    default:
      break;
  }
  throw new InputValidationError(
    `Unsupported or invalid command: ${value.type}`,
  );
}

export function parseSubmittedCandidates(value: unknown): SubmittedCandidate[] {
  if (!Array.isArray(value) || value.length !== 3) {
    throw new InputValidationError('Submit exactly three candidates.');
  }
  return value.map((candidate) => {
    if (
      !isRecord(candidate) ||
      !hasOnly(candidate, ['label', 'description', 'commands', 'confidence']) ||
      typeof candidate.label !== 'string' ||
      candidate.label.trim().length === 0 ||
      candidate.label.length > 80 ||
      typeof candidate.description !== 'string' ||
      candidate.description.trim().length === 0 ||
      candidate.description.length > 500 ||
      !Array.isArray(candidate.commands) ||
      candidate.commands.length < 1 ||
      candidate.commands.length > 32 ||
      (candidate.confidence !== undefined &&
        (!finite(candidate.confidence) ||
          candidate.confidence < 0 ||
          candidate.confidence > 1))
    ) {
      throw new InputValidationError('Invalid candidate.');
    }
    return {
      label: candidate.label,
      description: candidate.description,
      commands: candidate.commands.map(parseCommand),
      ...(candidate.confidence === undefined
        ? {}
        : { confidence: candidate.confidence }),
    };
  });
}

export function changedPartsFor(
  commands: readonly PoseCommand[],
): readonly BodyPartId[] {
  const parts = new Set<BodyPartId>();
  for (const command of commands) {
    switch (command.type) {
      case 'translateTorso':
      case 'rotateTorso':
        parts.add('torso');
        break;
      case 'rotateJoint':
      case 'setJoint':
        parts.add(command.joint);
        break;
      case 'moveEffector':
        parts.add(command.effector);
        break;
      case 'applyTemplate':
        parts.add('wholeBody');
        break;
    }
  }
  return [...parts];
}
