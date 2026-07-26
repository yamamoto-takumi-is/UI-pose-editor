import type {
  BodyPartId,
  JointId,
  LimbId,
  Point,
  PoseState,
} from '../contracts';
import { clampPose } from '../core';
import type { InferredSkeleton } from './inferSkeleton';

function normalizeAngle(value: number): number {
  return Math.atan2(Math.sin(value), Math.cos(value));
}

const changedPartForLimb: Record<LimbId, BodyPartId> = {
  leftArm: 'leftArm',
  rightArm: 'rightArm',
  leftLeg: 'leftLeg',
  rightLeg: 'rightLeg',
};

const limbJoints: Record<
  LimbId,
  { first: JointId; second: JointId; usesWaist: boolean }
> = {
  leftArm: {
    first: 'leftShoulder',
    second: 'leftElbow',
    usesWaist: false,
  },
  rightArm: {
    first: 'rightShoulder',
    second: 'rightElbow',
    usesWaist: false,
  },
  leftLeg: { first: 'leftHip', second: 'leftKnee', usesWaist: true },
  rightLeg: { first: 'rightHip', second: 'rightKnee', usesWaist: true },
};

function directionAngle(from: Point, to: Point): number | null {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (
    !Number.isFinite(dx) ||
    !Number.isFinite(dy) ||
    Math.hypot(dx, dy) < 1e-6
  ) {
    return null;
  }
  return Math.atan2(-dx, dy);
}

export interface PoseFromSkeletonResult {
  pose: PoseState;
  changedParts: readonly BodyPartId[];
}

export function poseFromSkeleton(
  skeleton: InferredSkeleton,
  basePose: PoseState,
): PoseFromSkeletonResult {
  if (!skeleton.torso) return { pose: basePose, changedParts: [] };
  const torsoDirection = Math.atan2(
    skeleton.torso.bottom.y - skeleton.torso.top.y,
    skeleton.torso.bottom.x - skeleton.torso.top.x,
  );
  const torsoRotation = normalizeAngle(torsoDirection - Math.PI / 2);
  const changedParts: BodyPartId[] = ['torso'];
  let pose: PoseState = {
    version: 1,
    torso: { ...basePose.torso, rotation: torsoRotation },
    joints: { ...basePose.joints },
    bendHints: { ...basePose.bendHints },
  };
  if (skeleton.head) {
    const headOffset = {
      x: skeleton.head.center.x - skeleton.torso.top.x,
      y: skeleton.head.center.y - skeleton.torso.top.y,
    };
    const headVectorAngle = Math.atan2(-headOffset.x, headOffset.y);
    pose.joints.neck = normalizeAngle(
      headVectorAngle - Math.PI - torsoRotation,
    );
    pose = clampPose(pose).pose;
    changedParts.push('neck', 'head');
  }
  (Object.keys(changedPartForLimb) as LimbId[]).forEach((limb) => {
    const detection = skeleton.limbs[limb];
    if (!detection) return;
    const firstWorld = directionAngle(detection.anchor, detection.joint);
    const secondWorld = directionAngle(detection.joint, detection.target);
    const definition = limbJoints[limb];
    const parentAngle =
      torsoRotation + (definition.usesWaist ? pose.joints.waist : 0);

    if (firstWorld !== null) {
      pose.joints[definition.first] = normalizeAngle(firstWorld - parentAngle);
    }
    if (firstWorld !== null && secondWorld !== null) {
      const second = normalizeAngle(secondWorld - firstWorld);
      pose.joints[definition.second] = second;
      if (Math.abs(second) > 1e-6) {
        pose.bendHints[limb] = second < 0 ? -1 : 1;
      }
    }
    changedParts.push(changedPartForLimb[limb]);
  });

  return { pose: clampPose(pose).pose, changedParts };
}
