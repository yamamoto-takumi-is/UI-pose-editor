import type { BodyPartId, LimbId, PoseState } from '../contracts';
import { solveTwoBoneIK } from '../core';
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
  // The model torso is 220 units high. Mapping by torso height keeps sketch
  // proportions while the core IK enforces all fixed limb lengths.
  const scale = 220 / Math.max(1, skeleton.torso.height);

  (Object.keys(changedPartForLimb) as LimbId[]).forEach((limb) => {
    const detection = skeleton.limbs[limb];
    if (!detection) return;
    const target = {
      x: pose.torso.x + (detection.target.x - skeleton.torso!.center.x) * scale,
      y: pose.torso.y + (detection.target.y - skeleton.torso!.center.y) * scale,
    };
    pose = solveTwoBoneIK(pose, limb, target, {
      constraintsEnabled: true,
      preserveBend: true,
    }).pose;
    changedParts.push(changedPartForLimb[limb]);
  });

  return { pose, changedParts };
}
