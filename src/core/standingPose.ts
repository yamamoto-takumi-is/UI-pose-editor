import type { JointId, LimbId, PoseState } from '../contracts';

const degrees = (value: number) => (value * Math.PI) / 180;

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
      // In the front view, the character's left is screen-right. Mirrored
      // signs therefore open the limbs away from the torso on each side.
      leftShoulder: degrees(-32),
      leftElbow: degrees(12),
      rightShoulder: degrees(32),
      rightElbow: degrees(-12),
      leftHip: degrees(-4),
      leftKnee: 0,
      rightHip: degrees(4),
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
