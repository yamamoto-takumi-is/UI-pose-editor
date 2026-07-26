import type { JointId, PoseState } from '../../src/contracts';

const zeroJoints = {
  neck: 0,
  waist: 0,
  leftShoulder: 0,
  leftElbow: 0,
  rightShoulder: 0,
  rightElbow: 0,
  leftHip: 0,
  leftKnee: 0,
  rightHip: 0,
  rightKnee: 0,
} satisfies Record<JointId, number>;

export const standingPoseFixture: PoseState = {
  version: 1,
  torso: { x: 400, y: 350, rotation: 0 },
  joints: zeroJoints,
  bendHints: {
    leftArm: 1,
    rightArm: -1,
    leftLeg: 1,
    rightLeg: -1,
  },
};
