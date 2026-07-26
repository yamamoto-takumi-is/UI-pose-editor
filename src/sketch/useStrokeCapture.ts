import { useCallback, useRef, useState } from 'react';
import type { Point, Stroke } from '../contracts';

export interface StrokeCapture {
  strokes: readonly Stroke[];
  activePoints: readonly Point[];
  pointerHandlers: {
    onPointerDown(event: React.PointerEvent<SVGSVGElement>): void;
    onPointerMove(event: React.PointerEvent<SVGSVGElement>): void;
    onPointerUp(event: React.PointerEvent<SVGSVGElement>): void;
    onPointerCancel(event: React.PointerEvent<SVGSVGElement>): void;
  };
  undo(): void;
  clear(): void;
}

export function mapClientPointToViewBox(
  client: Point,
  bounds: Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>,
  viewBox: Pick<DOMRect, 'x' | 'y' | 'width' | 'height'>,
): Point {
  const renderedScale = Math.min(
    Math.max(1, bounds.width) / viewBox.width,
    Math.max(1, bounds.height) / viewBox.height,
  );
  const offsetX = (bounds.width - viewBox.width * renderedScale) / 2;
  const offsetY = (bounds.height - viewBox.height * renderedScale) / 2;
  return {
    x: (client.x - bounds.left - offsetX) / renderedScale + viewBox.x,
    y: (client.y - bounds.top - offsetY) / renderedScale + viewBox.y,
  };
}

function localPoint(event: React.PointerEvent<SVGSVGElement>): Point {
  const bounds = event.currentTarget.getBoundingClientRect();
  const svgViewBox = event.currentTarget.viewBox?.baseVal;
  const viewBox =
    svgViewBox &&
    Number.isFinite(svgViewBox.width) &&
    Number.isFinite(svgViewBox.height) &&
    svgViewBox.width > 0 &&
    svgViewBox.height > 0
      ? svgViewBox
      : {
          x: 0,
          y: 0,
          width: 360,
          height: 420,
        };
  // The SVG uses the default xMidYMid meet behavior. Use the same uniform
  // scale and letterbox offsets so recognition sees the point that was drawn.
  return mapClientPointToViewBox(
    { x: event.clientX, y: event.clientY },
    bounds,
    viewBox,
  );
}

export function useStrokeCapture(minimumPointDistance = 2.5): StrokeCapture {
  const [strokes, setStrokes] = useState<readonly Stroke[]>([]);
  const [activePoints, setActivePoints] = useState<readonly Point[]>([]);
  const activePointsRef = useRef<readonly Point[]>([]);
  const pointerId = useRef<number | null>(null);
  const startedAt = useRef(0);
  const sequence = useRef(0);

  const finish = useCallback((event: React.PointerEvent<SVGSVGElement>) => {
    const finishedPointerId = event.pointerId ?? 1;
    if (pointerId.current !== finishedPointerId) return;
    const points = activePointsRef.current;
    if (points.length > 0) {
      const id = `stroke-${sequence.current}`;
      sequence.current += 1;
      setStrokes((current) => [
        ...current,
        {
          id,
          points,
          startedAt: startedAt.current,
          endedAt: event.timeStamp,
        },
      ]);
    }
    if (event.currentTarget.hasPointerCapture?.(finishedPointerId)) {
      event.currentTarget.releasePointerCapture(finishedPointerId);
    }
    pointerId.current = null;
    activePointsRef.current = [];
    setActivePoints([]);
  }, []);

  return {
    strokes,
    activePoints,
    pointerHandlers: {
      onPointerDown(event) {
        if (pointerId.current !== null || event.button > 0) return;
        const nextPointerId = event.pointerId ?? 1;
        pointerId.current = nextPointerId;
        startedAt.current = event.timeStamp;
        event.currentTarget.setPointerCapture?.(nextPointerId);
        const points = [localPoint(event)];
        activePointsRef.current = points;
        setActivePoints(points);
      },
      onPointerMove(event) {
        if (pointerId.current !== (event.pointerId ?? 1)) return;
        const next = localPoint(event);
        setActivePoints((current) => {
          const previous = current[current.length - 1];
          if (
            previous &&
            Math.hypot(next.x - previous.x, next.y - previous.y) <
              minimumPointDistance
          ) {
            activePointsRef.current = current;
            return current;
          }
          const points = [...current, next];
          activePointsRef.current = points;
          return points;
        });
      },
      onPointerUp: finish,
      onPointerCancel: finish,
    },
    undo: () => setStrokes((current) => current.slice(0, -1)),
    clear: () => {
      pointerId.current = null;
      activePointsRef.current = [];
      setActivePoints([]);
      setStrokes([]);
    },
  };
}
