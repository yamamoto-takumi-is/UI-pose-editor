import type { LimbId, Point, Stroke } from '../contracts';
import { classifyLimbs, type LimbDetection } from './classifyLimbs';
import { detectHead, type HeadDetection } from './detectHead';
import {
  detectTorso,
  inferTorsoAnchors,
  type TorsoAnchors,
  type TorsoDetection,
} from './detectTorso';

export interface InferredSkeleton {
  head: HeadDetection | null;
  torso: TorsoDetection | null;
  anchors: TorsoAnchors | null;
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
      anchors: null,
      limbs: {},
      ambiguousSides: false,
      warnings: [...warnings, '胴体を認識できませんでした'],
      confidence: 0,
    };
  }

  const excluded = new Set([torso.stroke.id]);
  if (head) excluded.add(head.stroke.id);
  const anchors = inferTorsoAnchors(torso);
  const classification = classifyLimbs(strokes, torso, excluded, anchors);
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

  if (detectedLimbs.some((limb) => limb.snapped)) {
    warnings.push('胴体に届かない線を最寄りの肩または股へ補正しました');
  }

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
    anchors,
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
  const swapToAnchor = (
    value: LimbDetection | undefined,
    limb: LimbId,
  ): LimbDetection | undefined => {
    const swapped = swap(value, limb);
    const anchor = skeleton.anchors?.limbs[limb];
    return swapped && anchor ? { ...swapped, anchor } : swapped;
  };
  return {
    ...skeleton,
    limbs: {
      leftArm: swapToAnchor(skeleton.limbs.rightArm, 'leftArm'),
      rightArm: swapToAnchor(skeleton.limbs.leftArm, 'rightArm'),
      leftLeg: swapToAnchor(skeleton.limbs.rightLeg, 'leftLeg'),
      rightLeg: swapToAnchor(skeleton.limbs.leftLeg, 'rightLeg'),
    },
  };
}

export function skeletonAnchor(torso: TorsoDetection, limb: LimbId): Point {
  return inferTorsoAnchors(torso).limbs[limb];
}
