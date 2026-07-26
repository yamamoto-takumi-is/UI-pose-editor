import type { LimbId, Point, Stroke } from '../contracts';
import { pathLength } from './simplify';
import {
  inferTorsoAnchors,
  type TorsoAnchors,
  type TorsoDetection,
} from './detectTorso';

export interface LimbDetection {
  limb: LimbId;
  stroke: Stroke;
  points: readonly Point[];
  anchor: Point;
  attachment: Point;
  joint: Point;
  target: Point;
  snapped: boolean;
  anchorDistance: number;
  confidence: number;
}

export interface LimbClassification {
  limbs: Partial<Record<LimbId, LimbDetection>>;
  ambiguous: boolean;
}

const limbOrder: readonly LimbId[] = [
  'leftArm',
  'rightArm',
  'leftLeg',
  'rightLeg',
];

function nearestIndex(points: readonly Point[], anchor: Point): number {
  let best = 0;
  let bestDistance = Number.POSITIVE_INFINITY;
  points.forEach((point, index) => {
    const distance = Math.hypot(point.x - anchor.x, point.y - anchor.y);
    if (distance < bestDistance) {
      best = index;
      bestDistance = distance;
    }
  });
  return best;
}

function orient(points: readonly Point[], anchor: Point): readonly Point[] {
  const first = points[0]!;
  const last = points[points.length - 1]!;
  return Math.hypot(first.x - anchor.x, first.y - anchor.y) <=
    Math.hypot(last.x - anchor.x, last.y - anchor.y)
    ? points
    : [...points].reverse();
}

function bendPoint(points: readonly Point[]): Point {
  if (points.length <= 2) return points[Math.floor((points.length - 1) / 2)]!;
  const first = points[0]!;
  const last = points[points.length - 1]!;
  let best = points[1]!;
  let bestDistance = -1;
  for (const point of points.slice(1, -1)) {
    const numerator = Math.abs(
      (last.y - first.y) * point.x -
        (last.x - first.x) * point.y +
        last.x * first.y -
        last.y * first.x,
    );
    const distance =
      numerator / Math.max(1, Math.hypot(last.y - first.y, last.x - first.x));
    if (distance > bestDistance) {
      best = point;
      bestDistance = distance;
    }
  }
  return best;
}

export function classifyLimbs(
  strokes: readonly Stroke[],
  torso: TorsoDetection,
  excludedIds: ReadonlySet<string>,
  torsoAnchors: TorsoAnchors = inferTorsoAnchors(torso),
): LimbClassification {
  const shoulderY = torso.top.y;
  const hipY = torso.bottom.y;
  const anchors = torsoAnchors.limbs;
  const available = strokes.filter(
    (stroke) => !excludedIds.has(stroke.id) && pathLength(stroke.points) >= 16,
  );
  const scored = available.flatMap((stroke) =>
    limbOrder.map((limb) => {
      const anchor = anchors[limb];
      const index = nearestIndex(stroke.points, anchor);
      const anchorDistance = Math.hypot(
        stroke.points[index]!.x - anchor.x,
        stroke.points[index]!.y - anchor.y,
      );
      const oriented = orient(stroke.points, anchor);
      const target = oriented[oriented.length - 1]!;
      const isArm = limb.endsWith('Arm');
      const sideSign = limb.startsWith('left') ? 1 : -1;
      const sideOffset = sideSign * (target.x - torso.center.x);
      const sideFit = Math.max(0, Math.min(1, 0.5 + sideOffset / 80));
      const verticalFit = isArm
        ? target.y < hipY + torso.height * 0.35
          ? 1
          : 0.2
        : target.y > shoulderY + torso.height * 0.35
          ? 1
          : 0.2;
      const score =
        sideOffset < -10
          ? 0
          : Math.max(0, 1 - anchorDistance / Math.max(45, torso.height)) *
              0.55 +
            sideFit * 0.25 +
            verticalFit * 0.2;
      return { stroke, limb, oriented, target, anchorDistance, score };
    }),
  );

  const limbs: Partial<Record<LimbId, LimbDetection>> = {};
  const used = new Set<string>();
  let ambiguous = false;
  for (const limb of limbOrder) {
    const choices = scored
      .filter((item) => item.limb === limb && !used.has(item.stroke.id))
      .sort(
        (a, b) => b.score - a.score || a.stroke.id.localeCompare(b.stroke.id),
      );
    const selected = choices[0];
    if (!selected || selected.score < 0.35) continue;
    if (choices[1] && selected.score - choices[1].score < 0.1) ambiguous = true;
    if (Math.abs(selected.target.x - torso.center.x) < 18) ambiguous = true;
    used.add(selected.stroke.id);
    limbs[limb] = {
      limb,
      stroke: selected.stroke,
      points: selected.oriented,
      anchor: { ...anchors[limb] },
      attachment: selected.oriented[0]!,
      joint: bendPoint(selected.oriented),
      target: selected.target,
      snapped:
        selected.anchorDistance >
        Math.max(14, Math.min(torso.width, torso.height) * 0.15),
      anchorDistance: selected.anchorDistance,
      confidence: selected.score,
    };
  }
  return { limbs, ambiguous };
}
