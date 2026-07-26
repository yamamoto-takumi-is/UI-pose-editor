import type { PoseState } from '../../src/contracts';

export function pose(x = 400): PoseState {
  return {
    version: 1,
    torso: { x, y: 360, rotation: 0 },
    joints: {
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
    },
    bendHints: { leftArm: 1, rightArm: -1, leftLeg: 1, rightLeg: -1 },
  };
}
