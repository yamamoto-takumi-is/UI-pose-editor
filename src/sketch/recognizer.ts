import type {
  PoseCandidate,
  SketchOverlayItem,
  SketchRecognitionResult,
  SketchRecognizer,
  Stroke,
  PoseState,
  LimbId,
  Point,
} from '../contracts';
import { inferSkeleton, swapSkeletonSides } from './inferSkeleton';
import { normalizeStrokes } from './normalize';
import { poseFromSkeleton } from './poseFromSkeleton';
import { pathLength, simplifyPoints } from './simplify';

const limbLabels: Record<LimbId, string> = {
  leftArm: '人物の左腕',
  rightArm: '人物の右腕',
  leftLeg: '人物の左脚',
  rightLeg: '人物の右脚',
};

function createOverlay(
  skeleton: ReturnType<typeof inferSkeleton>,
  toInput: (point: Point) => Point,
): readonly SketchOverlayItem[] {
  const pathToInput = (points: readonly Point[]) => points.map(toInput);
  const overlay: SketchOverlayItem[] = [];
  if (skeleton.head) {
    overlay.push({
      kind: 'path',
      id: 'recognized-head',
      label: '頭',
      points: pathToInput(skeleton.head.stroke.points),
    });
    overlay.push({
      kind: 'point',
      id: 'head-center',
      label: '頭の中心',
      point: toInput(skeleton.head.center),
    });
  }
  if (skeleton.torso) {
    overlay.push({
      kind: 'path',
      id: 'recognized-torso',
      label: '胴体',
      points: pathToInput(skeleton.torso.stroke.points),
    });
    if (skeleton.anchors) {
      const anchorLabels = {
        neck: '首',
        leftArm: '左肩',
        rightArm: '右肩',
        leftLeg: '左股',
        rightLeg: '右股',
      } as const;
      overlay.push({
        kind: 'point',
        id: 'neck-anchor',
        label: anchorLabels.neck,
        point: toInput(skeleton.anchors.neck),
      });
      (Object.keys(limbLabels) as LimbId[]).forEach((limb) => {
        overlay.push({
          kind: 'point',
          id: `${limb}-anchor`,
          label: anchorLabels[limb],
          point: toInput(skeleton.anchors!.limbs[limb]),
        });
      });
    }
  }
  (Object.keys(limbLabels) as LimbId[]).forEach((limb) => {
    const detection = skeleton.limbs[limb];
    if (!detection) return;
    overlay.push({
      kind: 'path',
      id: `recognized-${limb}`,
      label: limbLabels[limb],
      points: pathToInput(
        detection.snapped
          ? [detection.anchor, ...detection.points]
          : detection.points,
      ),
    });
    overlay.push({
      kind: 'point',
      id: `${limb}-joint`,
      label: limb.endsWith('Arm') ? '推定ひじ' : '推定ひざ',
      point: toInput(detection.joint),
    });
    overlay.push({
      kind: 'target',
      id: `${limb}-target`,
      label: limb.endsWith('Arm') ? '推定手先' : '推定足先',
      point: toInput(detection.target),
    });
  });
  return overlay;
}

function candidateFor(
  skeleton: ReturnType<typeof inferSkeleton>,
  basePose: PoseState,
  suffix: string,
  label: string,
  confidenceAdjustment = 0,
): PoseCandidate {
  const converted = poseFromSkeleton(skeleton, basePose);
  return {
    id: `sketch-${suffix}`,
    source: 'sketch',
    label,
    description: '描線から推定した全身姿勢です。確認してから適用してください。',
    pose: converted.pose,
    changedParts: converted.changedParts,
    confidence: Math.max(
      0,
      Math.min(1, skeleton.confidence + confidenceAdjustment),
    ),
    warnings: skeleton.warnings,
  };
}

export class DeterministicSketchRecognizer implements SketchRecognizer {
  recognize(
    strokes: readonly Stroke[],
    basePose: PoseState,
  ): SketchRecognitionResult {
    const warnings: string[] = [];
    const normalized = normalizeStrokes(strokes);
    const prepared = normalized.strokes
      .filter((stroke) => {
        const keep = pathLength(stroke.points) >= 8;
        if (!keep) warnings.push('短すぎる線をノイズとして無視しました');
        return keep;
      })
      .map((stroke) => ({
        ...stroke,
        points: simplifyPoints(stroke.points, 2),
      }));
    if (prepared.length === 0) {
      return {
        candidates: [],
        overlay: [],
        warnings: [...warnings, '認識できる描線がありません'],
      };
    }

    const skeleton = inferSkeleton(prepared);
    warnings.push(...skeleton.warnings);
    if (!skeleton.torso) {
      return {
        candidates: [],
        overlay: createOverlay(skeleton, normalized.toInput),
        warnings,
      };
    }
    const candidates = [
      candidateFor(skeleton, basePose, 'primary', '認識候補'),
    ];
    if (skeleton.ambiguousSides) {
      candidates.push(
        candidateFor(
          swapSkeletonSides(skeleton),
          basePose,
          'sides-swapped',
          '左右を入れ替えた候補',
          -0.04,
        ),
      );
    }

    return {
      candidates: candidates.slice(0, 3),
      overlay: createOverlay(skeleton, normalized.toInput),
      warnings: [...new Set(warnings)],
    };
  }
}

export const sketchRecognizer: SketchRecognizer =
  new DeterministicSketchRecognizer();
