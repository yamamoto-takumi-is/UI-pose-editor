import type { Point, Stroke } from '../contracts';
import { pathLength } from './simplify';

export interface TorsoDetection {
  stroke: Stroke;
  center: Point;
  top: Point;
  bottom: Point;
  width: number;
  height: number;
  confidence: number;
}

export function detectTorso(
  strokes: readonly Stroke[],
  excludedId?: string,
  headCenter?: Point,
): TorsoDetection | null {
  const allPoints = strokes.flatMap((stroke) => stroke.points);
  if (allPoints.length === 0) return null;
  const sketchCenterX =
    (Math.min(...allPoints.map((point) => point.x)) +
      Math.max(...allPoints.map((point) => point.x))) /
    2;

  const candidates = strokes
    .filter(
      (stroke) => stroke.id !== excludedId && pathLength(stroke.points) >= 18,
    )
    .map((stroke) => {
      const xs = stroke.points.map((point) => point.x);
      const ys = stroke.points.map((point) => point.y);
      const minY = Math.min(...ys);
      const maxY = Math.max(...ys);
      const width = Math.max(...xs) - Math.min(...xs);
      const height = maxY - minY;
      const center = {
        x: (Math.min(...xs) + Math.max(...xs)) / 2,
        y: (minY + maxY) / 2,
      };
      const topPoints = stroke.points.filter(
        (point) => point.y <= minY + height * 0.3,
      );
      const bottomPoints = stroke.points.filter(
        (point) => point.y >= maxY - height * 0.3,
      );
      const average = (points: readonly Point[], fallbackY: number): Point => ({
        x:
          points.reduce((sum, point) => sum + point.x, 0) /
          Math.max(1, points.length),
        y: fallbackY,
      });
      const centrality = Math.max(
        0,
        1 - Math.abs(center.x - sketchCenterX) / 140,
      );
      const verticality = Math.min(1, height / Math.max(1, width));
      const belowHead = headCenter ? (center.y > headCenter.y ? 1 : 0.2) : 0.7;
      const confidence =
        centrality * 0.35 +
        verticality * 0.35 +
        belowHead * 0.2 +
        Math.min(1, pathLength(stroke.points) / 160) * 0.1;
      return {
        stroke,
        center,
        top: average(topPoints, minY),
        bottom: average(bottomPoints, maxY),
        width,
        height,
        confidence,
      };
    })
    .filter((candidate) => candidate.height >= 16)
    .sort(
      (a, b) =>
        b.confidence - a.confidence || a.stroke.id.localeCompare(b.stroke.id),
    );

  return candidates[0] ?? null;
}
