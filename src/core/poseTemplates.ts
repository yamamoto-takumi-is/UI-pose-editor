import type { PoseState, PoseTemplateId } from '../contracts';
import { clampPose } from './constraints';
import { clonePose, createStandingPose } from './standingPose';

export interface PoseTemplate {
  id: PoseTemplateId;
  label: string;
  description: string;
  pose: PoseState;
}

const degrees = (value: number) => (value * Math.PI) / 180;
const withJoints = (
  changes: Partial<PoseState['joints']>,
  torso: Partial<PoseState['torso']> = {},
): PoseState => {
  const pose = createStandingPose();
  Object.assign(pose.torso, torso);
  Object.assign(pose.joints, changes);
  for (const limb of ['leftArm', 'rightArm', 'leftLeg', 'rightLeg'] as const) {
    const joint =
      limb === 'leftArm'
        ? 'leftElbow'
        : limb === 'rightArm'
          ? 'rightElbow'
          : limb === 'leftLeg'
            ? 'leftKnee'
            : 'rightKnee';
    pose.bendHints[limb] = pose.joints[joint] < 0 ? -1 : 1;
  }
  return clampPose(pose).pose;
};

export const POSE_TEMPLATES: Readonly<Record<PoseTemplateId, PoseTemplate>> = {
  standing: {
    id: 'standing',
    label: '立位',
    description: '左右対称に近い、自然な直立姿勢です。',
    pose: createStandingPose(),
  },
  clark: {
    id: 'clark',
    label: 'クラーク博士',
    description: '人物の右腕を斜め上へ伸ばし、進行方向を指す姿勢です。',
    pose: withJoints({
      rightShoulder: degrees(125),
      rightElbow: degrees(8),
      leftShoulder: degrees(-24),
      leftElbow: degrees(16),
      neck: degrees(-8),
    }),
  },
  running: {
    id: 'running',
    label: '走る',
    description: '人物の右腕と左脚を前へ、左腕と右脚を後ろへ振る走行姿勢です。',
    pose: withJoints(
      {
        leftShoulder: degrees(-35),
        leftElbow: degrees(20),
        rightShoulder: degrees(125),
        rightElbow: degrees(-55),
        leftHip: degrees(-115),
        leftKnee: degrees(95),
        rightHip: degrees(28),
        rightKnee: degrees(-12),
        neck: degrees(-8),
      },
      { rotation: degrees(8) },
    ),
  },
  shiko: {
    id: 'shiko',
    label: '四股',
    description: '腰を落とし、片脚を高く外側へ上げた力強い姿勢です。',
    pose: withJoints(
      {
        waist: degrees(-8),
        leftShoulder: degrees(-75),
        leftElbow: degrees(28),
        rightShoulder: degrees(75),
        rightElbow: degrees(-28),
        leftHip: degrees(-105),
        leftKnee: degrees(55),
        rightHip: degrees(42),
        rightKnee: degrees(-82),
      },
      { y: 360 },
    ),
  },
};

export function getPoseTemplate(templateId: PoseTemplateId): PoseTemplate {
  const template = POSE_TEMPLATES[templateId];
  return { ...template, pose: clonePose(template.pose) };
}
