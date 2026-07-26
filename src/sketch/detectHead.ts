import type { Point, Stroke } from '../contracts';
import { pathLength } from './simplify';

export interface HeadDetection {
  stroke: Stroke;
  center: Point;
  radius: number;
  confidence: number;
}

export function detectHead(strokes: readonly Stroke[]): HeadDetection | null {
  const detections = strokes.flatMap((stroke) => {
    if (stroke.points.length < 4) return [];
    const length = pathLength(stroke.points);
    const first = stroke.points[0]!;
    const last = stroke.points[stroke.points.length - 1]!;
    const closure = Math.hypot(last.x - first.x, last.y - first.y);
    const xs = stroke.points.map((point) => point.x);
    const ys = stroke.points.map((point) => point.y);
    const width = Math.max(...xs) - Math.min(...xs);
    const height = Math.max(...ys) - Math.min(...ys);
    const aspect =
      Math.min(width, height) / Math.max(1, Math.max(width, height));
    if (closure > Math.max(14, length * 0.22) || aspect < 0.48) return [];
    const center = {
      x: (Math.min(...xs) + Math.max(...xs)) / 2,
      y: (Math.min(...ys) + Math.max(...ys)) / 2,
    };
    const radius = (width + height) / 4;
    const circumference = 2 * Math.PI * Math.max(1, radius);
    const confidence = Math.max(
      0,
      Math.min(
        1,
        aspect * 0.5 + (1 - Math.abs(length / circumference - 1)) * 0.5,
      ),
    );
    return [{ stroke, center, radius, confidence }];
  });

  return (
    detections.sort(
      (a, b) => a.center.y - b.center.y || b.confidence - a.confidence,
    )[0] ?? null
  );
}
