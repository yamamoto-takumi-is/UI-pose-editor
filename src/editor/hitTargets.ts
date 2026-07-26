import type {
  BodyPointId,
  BodyPartId,
  BodySegmentId,
  EditorSelection,
  EndEffectorId,
  JointId,
} from '../contracts';

export type HandleId =
  | 'torso'
  | 'torsoSurface'
  | 'torsoRotation'
  | `joint:${JointId}`
  | `segment:${BodySegmentId}`
  | `effector:${EndEffectorId}`;

export interface HandleDefinition {
  id: HandleId;
  label: string;
  selection: EditorSelection;
  selectedPart: BodyPartId;
}

const japaneseJointNames: Record<JointId, string> = {
  neck: '首',
  waist: '腰',
  leftShoulder: '左肩',
  leftElbow: '左肘',
  rightShoulder: '右肩',
  rightElbow: '右肘',
  leftHip: '左股関節',
  leftKnee: '左膝',
  rightHip: '右股関節',
  rightKnee: '右膝',
};

const japaneseSegmentNames: Record<BodySegmentId, string> = {
  head: '頭',
  torso: '胴体',
  leftUpperArm: '左上腕',
  leftForearm: '左前腕',
  rightUpperArm: '右上腕',
  rightForearm: '右前腕',
  leftThigh: '左太もも',
  leftShin: '左すね',
  rightThigh: '右太もも',
  rightShin: '右すね',
};

const japaneseEffectorNames: Record<EndEffectorId, string> = {
  leftHand: '左手',
  rightHand: '右手',
  leftFoot: '左足',
  rightFoot: '右足',
};

export const jointIds = Object.keys(japaneseJointNames) as JointId[];
export const segmentIds = Object.keys(japaneseSegmentNames) as BodySegmentId[];
export const effectorIds = Object.keys(
  japaneseEffectorNames,
) as EndEffectorId[];

export function jointHandle(joint: JointId): HandleDefinition {
  const parentSegment = {
    leftElbow: 'leftUpperArm',
    rightElbow: 'rightUpperArm',
    leftKnee: 'leftThigh',
    rightKnee: 'rightThigh',
  } as const;
  const segment = parentSegment[joint as keyof typeof parentSegment];
  if (segment) {
    return {
      id: `joint:${joint}`,
      label: `${japaneseSegmentNames[segment]}を回転`,
      selection: { kind: 'segment', segment },
      selectedPart: segment,
    };
  }
  return {
    id: `joint:${joint}`,
    label: `${japaneseJointNames[joint]}を回転`,
    selection: { kind: 'joint', joint },
    selectedPart: joint,
  };
}

export function segmentHandle(segment: BodySegmentId): HandleDefinition {
  return {
    id: `segment:${segment}`,
    label:
      segment === 'head'
        ? '頭を回転'
        : `${japaneseSegmentNames[segment]}を回転`,
    selection: { kind: 'segment', segment },
    selectedPart: segment,
  };
}

export function effectorHandle(effector: EndEffectorId): HandleDefinition {
  return {
    id: `effector:${effector}`,
    label: `${japaneseEffectorNames[effector]}をIKで移動`,
    selection: { kind: 'effector', effector },
    selectedPart: effector,
  };
}

export const torsoHandle: HandleDefinition = {
  id: 'torso',
  label: '胴体を移動',
  selection: { kind: 'torso' },
  selectedPart: 'wholeBody',
};

export const torsoRotationHandle: HandleDefinition = {
  id: 'torsoRotation',
  label: '胴体を回転',
  selection: { kind: 'torso' },
  selectedPart: 'wholeBody',
};

export const torsoSurfaceHandle: HandleDefinition = {
  id: 'torsoSurface',
  label: '胴体面をドラッグして回転',
  selection: { kind: 'torso' },
  selectedPart: 'wholeBody',
};

export function selectionPart(selection: EditorSelection): BodyPartId {
  switch (selection.kind) {
    case 'torso':
      return 'wholeBody';
    case 'joint':
      return selection.joint;
    case 'segment':
      return selection.segment;
    case 'effector':
      return selection.effector;
  }
}

export function handleFromId(id: string): HandleDefinition | null {
  if (id === 'torso') return torsoHandle;
  if (id === 'torsoSurface') return torsoSurfaceHandle;
  if (id === 'torsoRotation') return torsoRotationHandle;
  const [kind, value] = id.split(':');
  if (kind === 'joint' && jointIds.includes(value as JointId)) {
    return jointHandle(value as JointId);
  }
  if (kind === 'segment' && segmentIds.includes(value as BodySegmentId)) {
    return segmentHandle(value as BodySegmentId);
  }
  if (kind === 'effector' && effectorIds.includes(value as EndEffectorId)) {
    return effectorHandle(value as EndEffectorId);
  }
  return null;
}

export const segmentJoint: Partial<Record<BodySegmentId, JointId>> = {
  head: 'neck',
  leftUpperArm: 'leftShoulder',
  leftForearm: 'leftElbow',
  rightUpperArm: 'rightShoulder',
  rightForearm: 'rightElbow',
  leftThigh: 'leftHip',
  leftShin: 'leftKnee',
  rightThigh: 'rightHip',
  rightShin: 'rightKnee',
};

export const jointPoint: Record<JointId, BodyPointId> = {
  neck: 'neckBase',
  waist: 'waistCenter',
  leftShoulder: 'leftShoulder',
  leftElbow: 'leftElbow',
  rightShoulder: 'rightShoulder',
  rightElbow: 'rightElbow',
  leftHip: 'leftHip',
  leftKnee: 'leftKnee',
  rightHip: 'rightHip',
  rightKnee: 'rightKnee',
};

export const characterSegments: ReadonlyArray<{
  id: BodySegmentId;
  from: BodyPointId;
  to: BodyPointId;
}> = [
  { id: 'leftUpperArm', from: 'leftShoulder', to: 'leftElbow' },
  { id: 'leftForearm', from: 'leftElbow', to: 'leftHand' },
  { id: 'rightUpperArm', from: 'rightShoulder', to: 'rightElbow' },
  { id: 'rightForearm', from: 'rightElbow', to: 'rightHand' },
  { id: 'leftThigh', from: 'leftHip', to: 'leftKnee' },
  { id: 'leftShin', from: 'leftKnee', to: 'leftFoot' },
  { id: 'rightThigh', from: 'rightHip', to: 'rightKnee' },
  { id: 'rightShin', from: 'rightKnee', to: 'rightFoot' },
];
