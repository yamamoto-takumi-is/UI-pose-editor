import type { Point, Stroke } from '../contracts';

export interface NormalizedSketch {
  strokes: readonly Stroke[];
  width: number;
  height: number;
}

export function normalizeStrokes(
  strokes: readonly Stroke[],
  width = 360,
  height = 420,
): NormalizedSketch {
  const finite = strokes
    .map((stroke) => ({
      ...stroke,
      points: stroke.points.filter(
        (point) => Number.isFinite(point.x) && Number.isFinite(point.y),
      ),
    }))
    .filter((stroke) => stroke.points.length > 0);
  const points = finite.flatMap((stroke) => stroke.points);
  if (points.length === 0) return { strokes: [], width, height };

  const minX = Math.min(...points.map((point) => point.x));
  const maxX = Math.max(...points.map((point) => point.x));
  const minY = Math.min(...points.map((point) => point.y));
  const maxY = Math.max(...points.map((point) => point.y));
  const sourceWidth = Math.max(1, maxX - minX);
  const sourceHeight = Math.max(1, maxY - minY);
  const padding = 24;
  const scale = Math.min(
    (width - padding * 2) / sourceWidth,
    (height - padding * 2) / sourceHeight,
  );
  const offsetX = (width - sourceWidth * scale) / 2;
  const offsetY = (height - sourceHeight * scale) / 2;
  const normalize = (point: Point): Point => ({
    x: offsetX + (point.x - minX) * scale,
    y: offsetY + (point.y - minY) * scale,
  });

  return {
    width,
    height,
    strokes: finite.map((stroke) => ({
      ...stroke,
      points: stroke.points.map(normalize),
    })),
  };
}
