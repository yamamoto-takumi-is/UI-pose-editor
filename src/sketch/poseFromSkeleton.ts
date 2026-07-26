import type { BodyPartId, LimbId, PoseState } from '../contracts';
import { clampPose, computeJointPositions, solveTwoBoneIK } from '../core';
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
  // The model torso is 220 units high. Mapping by torso height keeps sketch
  // proportions while the core IK enforces all fixed limb lengths.
  const scale = 220 / Math.max(1, skeleton.torso.height);

  (Object.keys(changedPartForLimb) as LimbId[]).forEach((limb) => {
    const detection = skeleton.limbs[limb];
    if (!detection) return;
    const modelAnchorId =
      limb === 'leftArm'
        ? 'leftShoulder'
        : limb === 'rightArm'
          ? 'rightShoulder'
          : limb === 'leftLeg'
            ? 'leftHip'
            : 'rightHip';
    const modelAnchor = computeJointPositions(pose).points[modelAnchorId];
    const target = {
      x: modelAnchor.x + (detection.target.x - detection.anchor.x) * scale,
      y: modelAnchor.y + (detection.target.y - detection.anchor.y) * scale,
    };
    const proximal = {
      x: detection.joint.x - detection.anchor.x,
      y: detection.joint.y - detection.anchor.y,
    };
    const distal = {
      x: detection.target.x - detection.joint.x,
      y: detection.target.y - detection.joint.y,
    };
    const cross = proximal.x * distal.y - proximal.y * distal.x;
    if (Math.abs(cross) > 1e-6) {
      pose.bendHints[limb] = cross > 0 ? -1 : 1;
    }
    pose = solveTwoBoneIK(pose, limb, target, {
      constraintsEnabled: true,
      preserveBend: true,
    }).pose;
    changedParts.push(changedPartForLimb[limb]);
  });

  return { pose, changedParts };
}
