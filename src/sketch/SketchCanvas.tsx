import type { Point, SketchOverlayItem, Stroke } from '../contracts';
import { RecognitionOverlay } from './RecognitionOverlay';
import { SketchGuide } from './SketchGuide';
import styles from './sketch.module.css';

export interface SketchCanvasProps {
  strokes: readonly Stroke[];
  activePoints: readonly Point[];
  overlay: readonly SketchOverlayItem[];
  pointerHandlers: React.SVGProps<SVGSVGElement>;
}

function pointsAttribute(points: readonly Point[]): string {
  return points.map((point) => `${point.x},${point.y}`).join(' ');
}

export function SketchCanvas({
  strokes,
  activePoints,
  overlay,
  pointerHandlers,
}: SketchCanvasProps) {
  const hasInput = strokes.length > 0 || activePoints.length > 0;
  return (
    <div className={styles.canvasFrame}>
      {!hasInput && (
        <p className={styles.instruction}>
          全身を描いてください。線の順序は自由です
        </p>
      )}
      <svg
        className={styles.canvas}
        viewBox="0 0 360 420"
        role="img"
        aria-label="全身スケッチ入力"
        {...pointerHandlers}
      >
        <SketchGuide hasInput={hasInput} />
        <g className={styles.strokes}>
          {strokes.map((stroke) => (
            <polyline key={stroke.id} points={pointsAttribute(stroke.points)} />
          ))}
          {activePoints.length > 0 && (
            <polyline points={pointsAttribute(activePoints)} />
          )}
        </g>
        <RecognitionOverlay items={overlay} />
      </svg>
    </div>
  );
}
