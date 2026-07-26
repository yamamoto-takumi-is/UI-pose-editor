import type { JointId, LimbId, PoseState } from '../contracts';

export const JOINT_IDS: readonly JointId[] = [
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
];

export const LIMB_IDS: readonly LimbId[] = [
  'leftArm',
  'rightArm',
  'leftLeg',
  'rightLeg',
];

export function createStandingPose(): PoseState {
  return {
    version: 1,
    torso: { x: 400, y: 330, rotation: 0 },
    joints: {
      neck: 0,
      waist: 0,
      leftShoulder: 0.12,
      leftElbow: 0,
      rightShoulder: -0.12,
      rightElbow: 0,
      leftHip: 0.08,
      leftKnee: 0,
      rightHip: -0.08,
      rightKnee: 0,
    },
    bendHints: {
      leftArm: 1,
      rightArm: -1,
      leftLeg: 1,
      rightLeg: -1,
    },
  };
}

export function clonePose(pose: PoseState): PoseState {
  return {
    version: 1,
    torso: { ...pose.torso },
    joints: { ...pose.joints },
    bendHints: { ...pose.bendHints },
  };
}
