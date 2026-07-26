import type { JointId, PoseCandidate, PoseState } from '../../src/contracts';

const jointIds: JointId[] = [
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

export const standingFixture: PoseState = {
  version: 1,
  torso: { x: 400, y: 350, rotation: 0 },
  joints: Object.fromEntries(jointIds.map((joint) => [joint, 0])) as Record<
    JointId,
    number
  >,
  bendHints: {
    leftArm: 1,
    rightArm: -1,
    leftLeg: 1,
    rightLeg: -1,
  },
};

describe('shared contracts', () => {
  it('represents a candidate without applying it to the current pose', () => {
    const candidate: PoseCandidate = {
      id: 'standing',
      source: 'sketch',
      label: '立位',
      description: '初期姿勢',
      pose: standingFixture,
      changedParts: [],
      warnings: [],
    };

    expect(candidate.pose.version).toBe(1);
    expect(Object.keys(candidate.pose.joints)).toHaveLength(10);
  });
});
