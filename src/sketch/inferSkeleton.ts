import type { LimbId, Point, Stroke } from '../contracts';
import { classifyLimbs, type LimbDetection } from './classifyLimbs';
import { detectHead, type HeadDetection } from './detectHead';
import { detectTorso, type TorsoDetection } from './detectTorso';

export interface InferredSkeleton {
  head: HeadDetection | null;
  torso: TorsoDetection | null;
  limbs: Partial<Record<LimbId, LimbDetection>>;
  ambiguousSides: boolean;
  warnings: readonly string[];
  confidence: number;
}

export function inferSkeleton(strokes: readonly Stroke[]): InferredSkeleton {
  const head = detectHead(strokes);
  const torso = detectTorso(strokes, head?.stroke.id, head?.center);
  const warnings: string[] = [];
  if (!head) warnings.push('頭を認識できませんでした');
  if (!torso) {
    return {
      head,
      torso: null,
      limbs: {},
      ambiguousSides: false,
      warnings: [...warnings, '胴体を認識できませんでした'],
      confidence: 0,
    };
  }

  const excluded = new Set([torso.stroke.id]);
  if (head) excluded.add(head.stroke.id);
  const classification = classifyLimbs(strokes, torso, excluded);
  const detectedLimbs = Object.values(classification.limbs);
  const missingLabels: Record<LimbId, string> = {
    leftArm: '人物の左腕',
    rightArm: '人物の右腕',
    leftLeg: '人物の左脚',
    rightLeg: '人物の右脚',
  };
  (Object.keys(missingLabels) as LimbId[]).forEach((limb) => {
    if (!classification.limbs[limb]) {
      warnings.push(`${missingLabels[limb]}が不足しています（元の姿勢を維持）`);
    }
  });
  if (classification.ambiguous) warnings.push('人物の左右の割り当てが曖昧です');

  const partConfidence =
    detectedLimbs.reduce((sum, limb) => sum + limb.confidence, 0) / 4;
  const confidence = Math.max(
    0,
    Math.min(
      1,
      torso.confidence * 0.35 +
        (head?.confidence ?? 0.25) * 0.15 +
        partConfidence * 0.5,
    ),
  );
  if (confidence < 0.55) warnings.push('認識が不確かです');

  return {
    head,
    torso,
    limbs: classification.limbs,
    ambiguousSides: classification.ambiguous,
    warnings,
    confidence,
  };
}

export function swapSkeletonSides(
  skeleton: InferredSkeleton,
): InferredSkeleton {
  const swap = (
    value: LimbDetection | undefined,
    limb: LimbId,
  ): LimbDetection | undefined => (value ? { ...value, limb } : undefined);
  return {
    ...skeleton,
    limbs: {
      leftArm: swap(skeleton.limbs.rightArm, 'leftArm'),
      rightArm: swap(skeleton.limbs.leftArm, 'rightArm'),
      leftLeg: swap(skeleton.limbs.rightLeg, 'leftLeg'),
      rightLeg: swap(skeleton.limbs.leftLeg, 'rightLeg'),
    },
  };
}

export function skeletonAnchor(torso: TorsoDetection, limb: LimbId): Point {
  const halfWidth = Math.max(10, torso.width / 2);
  return {
    x:
      torso.center.x +
      (limb.startsWith('left') ? 1 : -1) *
        halfWidth *
        (limb.endsWith('Leg') ? 0.55 : 1),
    y: limb.endsWith('Arm') ? torso.top.y : torso.bottom.y,
  };
}
