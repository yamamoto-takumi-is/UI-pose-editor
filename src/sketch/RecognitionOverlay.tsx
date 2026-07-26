import type { SketchOverlayItem } from '../contracts';
import styles from './sketch.module.css';

export interface RecognitionOverlayProps {
  items: readonly SketchOverlayItem[];
}

function pathData(points: readonly { x: number; y: number }[]): string {
  return points
    .map((point, index) => `${index === 0 ? 'M' : 'L'}${point.x} ${point.y}`)
    .join(' ');
}

export function RecognitionOverlay({ items }: RecognitionOverlayProps) {
  return (
    <g className={styles.overlay} aria-label="認識オーバーレイ">
      {items.map((item, index) => {
        const colorClass = styles[`overlayColor${index % 5}`];
        if (item.kind === 'path') {
          const labelPoint = item.points[Math.floor(item.points.length / 2)];
          return (
            <g key={item.id} className={colorClass} data-overlay-id={item.id}>
              <path d={pathData(item.points)} />
              {labelPoint && (
                <text x={labelPoint.x + 5} y={labelPoint.y - 5}>
                  {item.label}
                </text>
              )}
            </g>
          );
        }
        if (item.kind === 'point') {
          return (
            <g key={item.id} className={colorClass} data-overlay-id={item.id}>
              <circle cx={item.point.x} cy={item.point.y} r="5" />
              <text x={item.point.x + 7} y={item.point.y - 7}>
                {item.label}
              </text>
            </g>
          );
        }
        return (
          <g key={item.id} className={colorClass} data-overlay-id={item.id}>
            <circle cx={item.point.x} cy={item.point.y} r="9" />
            <path
              d={`M${item.point.x - 12} ${item.point.y}H${item.point.x + 12}M${item.point.x} ${item.point.y - 12}V${item.point.y + 12}`}
            />
            <text x={item.point.x + 12} y={item.point.y - 9}>
              {item.label}
            </text>
          </g>
        );
      })}
    </g>
  );
}
