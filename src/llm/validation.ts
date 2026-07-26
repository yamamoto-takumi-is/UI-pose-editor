import type {
  CompanionHealth,
  PoseCandidate,
  PoseGenerationResponse,
  PoseState,
} from '../contracts';

export const MAX_PROMPT_LENGTH = 500;

const jointIds = [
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
const limbIds = ['leftArm', 'rightArm', 'leftLeg', 'rightLeg'] as const;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

export function isPoseState(value: unknown): value is PoseState {
  if (!isRecord(value) || value.version !== 1) return false;
  const torso = value.torso;
  const joints = value.joints;
  const bendHints = value.bendHints;
  return (
    isRecord(torso) &&
    isFiniteNumber(torso.x) &&
    isFiniteNumber(torso.y) &&
    isFiniteNumber(torso.rotation) &&
    isRecord(joints) &&
    jointIds.every((joint) => isFiniteNumber(joints[joint])) &&
    isRecord(bendHints) &&
    limbIds.every((limb) => bendHints[limb] === -1 || bendHints[limb] === 1)
  );
}

function isPoseCandidate(value: unknown): value is PoseCandidate {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === 'string' &&
    value.id.length > 0 &&
    value.source === 'llm' &&
    typeof value.label === 'string' &&
    typeof value.description === 'string' &&
    isPoseState(value.pose) &&
    Array.isArray(value.changedParts) &&
    value.changedParts.every((part) => typeof part === 'string') &&
    (value.confidence === undefined ||
      (isFiniteNumber(value.confidence) &&
        value.confidence >= 0 &&
        value.confidence <= 1)) &&
    Array.isArray(value.warnings) &&
    value.warnings.every((warning) => typeof warning === 'string')
  );
}

export function validateHealth(value: unknown): CompanionHealth {
  if (
    !isRecord(value) ||
    typeof value.connected !== 'boolean' ||
    typeof value.codexAvailable !== 'boolean' ||
    typeof value.message !== 'string' ||
    (value.version !== undefined && typeof value.version !== 'string')
  ) {
    throw new TypeError('Companion returned an invalid health response.');
  }
  return value as unknown as CompanionHealth;
}

export function validateGenerationResponse(
  value: unknown,
  expectedRequestId?: string,
): PoseGenerationResponse {
  if (
    !isRecord(value) ||
    typeof value.requestId !== 'string' ||
    value.requestId !== (expectedRequestId ?? value.requestId) ||
    typeof value.generatedAt !== 'string' ||
    !Number.isFinite(Date.parse(value.generatedAt)) ||
    !Array.isArray(value.candidates) ||
    value.candidates.length < 1 ||
    value.candidates.length > 3 ||
    !value.candidates.every(isPoseCandidate)
  ) {
    throw new TypeError('Companion returned an invalid generation response.');
  }
  return value as unknown as PoseGenerationResponse;
}
