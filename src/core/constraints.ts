import type {
  ConstraintResult,
  ConstraintViolation,
  JointId,
  PoseState,
} from '../contracts';
import { clamp, normalizeAngle, TAU } from './math';
import { clonePose, createStandingPose, JOINT_IDS } from './standingPose';

const degrees = (value: number) => (value * Math.PI) / 180;

export const JOINT_LIMITS: Readonly<
  Record<JointId, Readonly<{ min: number; max: number }>>
> = {
  neck: { min: degrees(-70), max: degrees(70) },
  waist: { min: degrees(-45), max: degrees(45) },
  leftShoulder: { min: degrees(-170), max: degrees(170) },
  leftElbow: { min: degrees(-150), max: degrees(150) },
  rightShoulder: { min: degrees(-170), max: degrees(170) },
  rightElbow: { min: degrees(-150), max: degrees(150) },
  leftHip: { min: degrees(-130), max: degrees(130) },
  leftKnee: { min: degrees(-150), max: degrees(150) },
  rightHip: { min: degrees(-130), max: degrees(130) },
  rightKnee: { min: degrees(-150), max: degrees(150) },
};

export const SAFE_COORDINATE_LIMIT = 10_000;

export function clampPose(pose: PoseState): ConstraintResult {
  const fallback = createStandingPose();
  const source =
    pose && pose.torso && pose.joints && pose.bendHints ? pose : fallback;
  const result = clonePose(fallback);
  const violations: ConstraintViolation[] = [];

  for (const coordinate of ['x', 'y'] as const) {
    const value = source.torso?.[coordinate];
    if (!Number.isFinite(value)) {
      violations.push({
        part: 'torso',
        kind: 'nonFinite',
        message: `Torso ${coordinate} must be finite.`,
      });
    } else {
      const bounded = clamp(
        value,
        -SAFE_COORDINATE_LIMIT,
        SAFE_COORDINATE_LIMIT,
      );
      result.torso[coordinate] = bounded;
      if (bounded !== value) {
        violations.push({
          part: 'torso',
          kind: 'coordinateLimit',
          message: `Torso ${coordinate} reached the safe coordinate limit.`,
        });
      }
    }
  }

  const rotation = source.torso?.rotation;
  if (!Number.isFinite(rotation)) {
    violations.push({
      part: 'torso',
      kind: 'nonFinite',
      message: 'Torso rotation must be finite.',
    });
  } else {
    result.torso.rotation = normalizeAngle(rotation);
  }

  for (const joint of JOINT_IDS) {
    const value = source.joints?.[joint];
    if (!Number.isFinite(value)) {
      violations.push({
        joint,
        part: joint,
        kind: 'nonFinite',
        message: `${joint} angle must be finite.`,
      });
      continue;
    }
    const normalized = normalizeAngle(value);
    const limit = JOINT_LIMITS[joint];
    const bounded = clamp(normalized, limit.min, limit.max);
    result.joints[joint] = bounded;
    if (bounded !== normalized) {
      violations.push({
        joint,
        part: joint,
        kind: 'jointLimit',
        message: `${joint} reached its joint limit.`,
      });
    }
  }

  for (const limb of Object.keys(result.bendHints) as Array<
    keyof PoseState['bendHints']
  >) {
    const hint = source.bendHints?.[limb];
    result.bendHints[limb] = hint === -1 ? -1 : 1;
    if (hint !== -1 && hint !== 1) {
      violations.push({
        part: limb,
        kind: 'nonFinite',
        message: `${limb} bend hint must be -1 or 1.`,
      });
    }
  }

  return { pose: result, clamped: violations.length > 0, violations };
}

export function clampPoseToSafetyLimits(pose: PoseState): ConstraintResult {
  const fallback = createStandingPose();
  const source =
    pose && pose.torso && pose.joints && pose.bendHints ? pose : fallback;
  const result = clonePose(fallback);
  const violations: ConstraintViolation[] = [];

  for (const coordinate of ['x', 'y'] as const) {
    const value = source.torso[coordinate];
    const safeValue = Number.isFinite(value)
      ? clamp(value, -SAFE_COORDINATE_LIMIT, SAFE_COORDINATE_LIMIT)
      : fallback.torso[coordinate];
    result.torso[coordinate] = safeValue;
    if (safeValue !== value) {
      violations.push({
        part: 'torso',
        kind: Number.isFinite(value) ? 'coordinateLimit' : 'nonFinite',
        message: `Torso ${coordinate} reached its safety limit.`,
      });
    }
  }
  const rotation = source.torso.rotation;
  result.torso.rotation = Number.isFinite(rotation)
    ? clamp(rotation, -TAU, TAU)
    : fallback.torso.rotation;
  if (result.torso.rotation !== rotation) {
    violations.push({
      part: 'torso',
      kind: Number.isFinite(rotation) ? 'jointLimit' : 'nonFinite',
      message: 'Torso rotation reached its safety limit.',
    });
  }
  for (const joint of JOINT_IDS) {
    const value = source.joints[joint];
    result.joints[joint] = Number.isFinite(value)
      ? clamp(value, -TAU, TAU)
      : fallback.joints[joint];
    if (result.joints[joint] !== value) {
      violations.push({
        joint,
        part: joint,
        kind: Number.isFinite(value) ? 'jointLimit' : 'nonFinite',
        message: `${joint} reached its safety limit.`,
      });
    }
  }
  for (const limb of Object.keys(result.bendHints) as Array<
    keyof PoseState['bendHints']
  >) {
    result.bendHints[limb] = source.bendHints[limb] === -1 ? -1 : 1;
  }
  return {
    pose: result,
    clamped: violations.length > 0,
    violations,
  };
}
