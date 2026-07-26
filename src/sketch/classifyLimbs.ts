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

function orientFromNearestEndpoint(
  points: readonly Point[],
  anchor: Point,
): readonly Point[] {
  const first = points[0]!;
  const last = points[points.length - 1]!;
  return Math.hypot(first.x - anchor.x, first.y - anchor.y) <=
    Math.hypot(last.x - anchor.x, last.y - anchor.y)
    ? points
    : [...points].reverse();
}

interface ScoredAssignment {
  stroke: Stroke;
  limb: LimbId;
  oriented: readonly Point[];
  target: Point;
  anchorDistance: number;
  score: number;
}

function rankedCompleteAssignments(
  scored: readonly ScoredAssignment[],
): readonly {
  score: number;
  assignments: readonly ScoredAssignment[];
}[] {
  const results: {
    score: number;
    assignments: readonly ScoredAssignment[];
  }[] = [];
  const visit = (
    limbIndex: number,
    used: ReadonlySet<string>,
    assignments: readonly ScoredAssignment[],
    score: number,
  ) => {
    if (limbIndex === limbOrder.length) {
      results.push({ score, assignments });
      return;
    }
    const limb = limbOrder[limbIndex]!;
    visit(limbIndex + 1, used, assignments, score);
    for (const choice of scored) {
      if (
        choice.limb !== limb ||
        choice.score < 0.35 ||
        used.has(choice.stroke.id)
      ) {
        continue;
      }
      visit(
        limbIndex + 1,
        new Set([...used, choice.stroke.id]),
        [...assignments, choice],
        score + choice.score,
      );
    }
  };
  visit(0, new Set(), [], 0);
  return results.sort(
    (a, b) =>
      b.assignments.length - a.assignments.length ||
      b.score - a.score ||
      a.assignments
        .map((item) => `${item.limb}:${item.stroke.id}`)
        .join('|')
        .localeCompare(
          b.assignments
            .map((item) => `${item.limb}:${item.stroke.id}`)
            .join('|'),
        ),
  );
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
      const oriented = orientFromNearestEndpoint(stroke.points, anchor);
      const attachment = oriented[0]!;
      const anchorDistance = Math.hypot(
        attachment.x - anchor.x,
        attachment.y - anchor.y,
      );
      const target = oriented[oriented.length - 1]!;
      const isArm = limb.endsWith('Arm');
      const sideSign = limb.startsWith('left') ? 1 : -1;
      const rootSideOffset = sideSign * (attachment.x - torso.center.x);
      const targetSideOffset = sideSign * (target.x - torso.center.x);
      const rootSideFit = Math.max(
        0,
        Math.min(1, 0.5 + rootSideOffset / Math.max(30, torso.width)),
      );
      const targetSideFit = Math.max(
        0,
        Math.min(1, 0.5 + targetSideOffset / Math.max(50, torso.width * 1.5)),
      );
      const verticalFit = isArm
        ? attachment.y < torso.center.y && target.y < hipY + torso.height * 0.35
          ? 1
          : 0.2
        : attachment.y > torso.center.y &&
            target.y > shoulderY + torso.height * 0.35
          ? 1
          : 0.2;
      const score =
        rootSideOffset < -Math.max(12, torso.width * 0.15)
          ? 0
          : Math.max(0, 1 - anchorDistance / Math.max(45, torso.height)) *
              0.55 +
            rootSideFit * 0.2 +
            targetSideFit * 0.1 +
            verticalFit * 0.15;
      return { stroke, limb, oriented, target, anchorDistance, score };
    }),
  );

  const limbs: Partial<Record<LimbId, LimbDetection>> = {};
  const ranked = rankedCompleteAssignments(scored);
  const best = ranked[0];
  const second = ranked.find(
    (candidate) =>
      candidate.assignments
        .map((item) => `${item.limb}:${item.stroke.id}`)
        .join('|') !==
      best?.assignments
        .map((item) => `${item.limb}:${item.stroke.id}`)
        .join('|'),
  );
  let ambiguous =
    Boolean(best && second) &&
    best!.assignments.length === second!.assignments.length &&
    best!.score - second!.score < 0.12;
  for (const selected of best?.assignments ?? []) {
    if (Math.abs(selected.oriented[0]!.x - torso.center.x) < 18) {
      ambiguous = true;
    }
    const limb = selected.limb;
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
