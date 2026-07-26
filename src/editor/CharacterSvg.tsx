import type { BodyPartId, BodyPointId, JointPositions } from '../contracts';
import { characterSegments } from './hitTargets';

interface CharacterSvgProps {
  positions: JointPositions;
  highlightedParts?: readonly BodyPartId[];
  ghost?: boolean;
}

function pointsAttribute(
  positions: JointPositions,
  ids: readonly BodyPointId[],
) {
  return ids
    .map((id) => `${positions.points[id].x},${positions.points[id].y}`)
    .join(' ');
}

export function CharacterSvg({
  positions,
  highlightedParts = [],
  ghost = false,
}: CharacterSvgProps) {
  const highlighted = new Set(highlightedParts);
  const isHighlighted = (part: BodyPartId) =>
    highlighted.has('wholeBody') || highlighted.has(part);
  const p = positions.points;
  const headRadius = Math.max(
    12,
    Math.hypot(p.headCenter.x - p.neckBase.x, p.headCenter.y - p.neckBase.y) *
      0.55,
  );

  return (
    <g
      data-testid={ghost ? 'ghost-pose' : 'character'}
      className={ghost ? 'poseGhost' : 'character'}
      aria-hidden="true"
    >
      <polygon
        data-part="torso"
        className={isHighlighted('torso') ? 'highlighted' : undefined}
        points={pointsAttribute(positions, [
          'torsoTopLeft',
          'torsoTopRight',
          'torsoBottomRight',
          'torsoBottomLeft',
        ])}
      />
      <line
        data-part="neck"
        x1={p.neckBase.x}
        y1={p.neckBase.y}
        x2={p.headCenter.x}
        y2={p.headCenter.y}
        className={isHighlighted('neck') ? 'highlighted' : undefined}
      />
      <circle
        data-part="head"
        cx={p.headCenter.x}
        cy={p.headCenter.y}
        r={headRadius}
        className={isHighlighted('head') ? 'highlighted' : undefined}
      />
      {characterSegments.map(({ id, from, to }) => (
        <line
          key={id}
          data-part={id}
          x1={p[from].x}
          y1={p[from].y}
          x2={p[to].x}
          y2={p[to].y}
          className={[
            id.includes('Arm') ? 'armSegment' : '',
            isHighlighted(id) ? 'highlighted' : '',
          ]
            .filter(Boolean)
            .join(' ')}
        />
      ))}
    </g>
  );
}
