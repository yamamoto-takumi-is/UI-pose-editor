import type { Point } from '../contracts';

function squaredDistance(a: Point, b: Point): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return dx * dx + dy * dy;
}

function squaredSegmentDistance(
  point: Point,
  start: Point,
  end: Point,
): number {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  if (dx === 0 && dy === 0) return squaredDistance(point, start);

  const t = Math.max(
    0,
    Math.min(
      1,
      ((point.x - start.x) * dx + (point.y - start.y) * dy) /
        (dx * dx + dy * dy),
    ),
  );
  return squaredDistance(point, { x: start.x + t * dx, y: start.y + t * dy });
}

/** Deterministic Ramer-Douglas-Peucker simplification. */
export function simplifyPoints(
  points: readonly Point[],
  epsilon = 2,
): readonly Point[] {
  if (points.length <= 2) return points.map((point) => ({ ...point }));

  const first = points[0]!;
  const last = points[points.length - 1]!;
  let farthestIndex = -1;
  let farthestDistance = epsilon * epsilon;

  for (let index = 1; index < points.length - 1; index += 1) {
    const distance = squaredSegmentDistance(points[index]!, first, last);
    if (distance > farthestDistance) {
      farthestDistance = distance;
      farthestIndex = index;
    }
  }

  if (farthestIndex < 0) return [{ ...first }, { ...last }];

  const left = simplifyPoints(points.slice(0, farthestIndex + 1), epsilon);
  const right = simplifyPoints(points.slice(farthestIndex), epsilon);
  return [...left.slice(0, -1), ...right];
}

export function pathLength(points: readonly Point[]): number {
  let length = 0;
  for (let index = 1; index < points.length; index += 1) {
    length += Math.sqrt(squaredDistance(points[index]!, points[index - 1]!));
  }
  return length;
}
