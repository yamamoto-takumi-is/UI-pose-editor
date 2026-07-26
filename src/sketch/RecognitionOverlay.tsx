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

interface LabelPlacement {
  x: number;
  y: number;
  textAnchor: 'start' | 'end';
  leader: string;
}

interface LabelBox {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

function overlaps(a: LabelBox, b: LabelBox): boolean {
  return !(
    a.right + 3 < b.left ||
    b.right + 3 < a.left ||
    a.bottom + 3 < b.top ||
    b.bottom + 3 < a.top
  );
}

function labelAnchor(item: SketchOverlayItem): { x: number; y: number } {
  return item.kind === 'path'
    ? (item.points[Math.floor(item.points.length / 2)] ?? { x: 0, y: 0 })
    : item.point;
}

function layoutOverlayLabels(
  items: readonly SketchOverlayItem[],
): readonly LabelPlacement[] {
  const occupied: LabelBox[] = [];
  return items.map((item) => {
    const anchor = labelAnchor(item);
    const width = Math.max(22, item.label.length * 11);
    const candidates = [
      { dx: 13, dy: -10, textAnchor: 'start' as const },
      { dx: 13, dy: 17, textAnchor: 'start' as const },
      { dx: -13, dy: -10, textAnchor: 'end' as const },
      { dx: -13, dy: 17, textAnchor: 'end' as const },
      { dx: 0, dy: -24, textAnchor: 'start' as const },
      { dx: 0, dy: 30, textAnchor: 'start' as const },
    ];
    const ranked = candidates.map((candidate, candidateIndex) => {
      const x = Math.max(6, Math.min(354, anchor.x + candidate.dx));
      const y = Math.max(14, Math.min(414, anchor.y + candidate.dy));
      const left = candidate.textAnchor === 'end' ? x - width : x;
      const box = {
        left,
        right: left + width,
        top: y - 11,
        bottom: y + 3,
      };
      const collisions = occupied.filter((other) =>
        overlaps(box, other),
      ).length;
      return { ...candidate, x, y, box, collisions, candidateIndex };
    });
    const chosen = ranked.sort(
      (a, b) =>
        a.collisions - b.collisions || a.candidateIndex - b.candidateIndex,
    )[0]!;
    occupied.push(chosen.box);
    const leaderEndX =
      chosen.textAnchor === 'end' ? chosen.x + 3 : chosen.x - 3;
    return {
      x: chosen.x,
      y: chosen.y,
      textAnchor: chosen.textAnchor,
      leader: `M${anchor.x} ${anchor.y}L${leaderEndX} ${chosen.y - 3}`,
    };
  });
}

export function RecognitionOverlay({ items }: RecognitionOverlayProps) {
  const labels = layoutOverlayLabels(items);
  return (
    <g className={styles.overlay} aria-label="認識オーバーレイ">
      {items.map((item, index) => {
        const colorClass = styles[`overlayColor${index % 5}`];
        const label = labels[index]!;
        const annotation = (
          <>
            <path
              className={styles.labelLeader}
              data-overlay-leader={item.id}
              d={label.leader}
            />
            <text
              x={label.x}
              y={label.y}
              textAnchor={label.textAnchor}
              data-overlay-label={item.id}
            >
              {item.label}
            </text>
          </>
        );
        if (item.kind === 'path') {
          return (
            <g key={item.id} className={colorClass} data-overlay-id={item.id}>
              <path d={pathData(item.points)} />
              {annotation}
            </g>
          );
        }
        if (item.kind === 'point') {
          return (
            <g key={item.id} className={colorClass} data-overlay-id={item.id}>
              <circle cx={item.point.x} cy={item.point.y} r="5" />
              {annotation}
            </g>
          );
        }
        return (
          <g key={item.id} className={colorClass} data-overlay-id={item.id}>
            <circle cx={item.point.x} cy={item.point.y} r="9" />
            <path
              d={`M${item.point.x - 12} ${item.point.y}H${item.point.x + 12}M${item.point.x} ${item.point.y - 12}V${item.point.y + 12}`}
            />
            {annotation}
          </g>
        );
      })}
    </g>
  );
}
