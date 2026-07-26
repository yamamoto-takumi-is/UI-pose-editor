import type { BodyPartId, BodyPointId, JointPositions } from '../contracts';
import { characterSegments } from './hitTargets';

interface CharacterSvgProps {
  positions: JointPositions;
  highlightedParts?: readonly BodyPartId[];
  renderOrder?: readonly BodyPartId[];
  ghost?: boolean;
}

type RenderGroupId =
  'torso' | 'neck' | 'head' | 'leftArm' | 'rightArm' | 'leftLeg' | 'rightLeg';

const defaultRenderOrder: readonly RenderGroupId[] = [
  'torso',
  'neck',
  'head',
  'leftArm',
  'rightArm',
  'leftLeg',
  'rightLeg',
];

const renderGroupByPart: Partial<Record<BodyPartId, RenderGroupId>> = {
  torso: 'torso',
  waist: 'torso',
  neck: 'neck',
  head: 'head',
  leftArm: 'leftArm',
  leftShoulder: 'leftArm',
  leftElbow: 'leftArm',
  leftUpperArm: 'leftArm',
  leftForearm: 'leftArm',
  leftHand: 'leftArm',
  rightArm: 'rightArm',
  rightShoulder: 'rightArm',
  rightElbow: 'rightArm',
  rightUpperArm: 'rightArm',
  rightForearm: 'rightArm',
  rightHand: 'rightArm',
  leftLeg: 'leftLeg',
  leftHip: 'leftLeg',
  leftKnee: 'leftLeg',
  leftThigh: 'leftLeg',
  leftShin: 'leftLeg',
  leftFoot: 'leftLeg',
  rightLeg: 'rightLeg',
  rightHip: 'rightLeg',
  rightKnee: 'rightLeg',
  rightThigh: 'rightLeg',
  rightShin: 'rightLeg',
  rightFoot: 'rightLeg',
};

function orderedRenderGroups(renderOrder: readonly BodyPartId[]) {
  const result = [...defaultRenderOrder];
  for (const part of renderOrder) {
    const group = renderGroupByPart[part];
    if (!group) continue;
    result.splice(result.indexOf(group), 1);
    result.push(group);
  }
  return result;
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
  renderOrder = [],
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
  const segmentsByGroup = {
    leftArm: characterSegments.filter(
      ({ id }) => id === 'leftUpperArm' || id === 'leftForearm',
    ),
    rightArm: characterSegments.filter(
      ({ id }) => id === 'rightUpperArm' || id === 'rightForearm',
    ),
    leftLeg: characterSegments.filter(
      ({ id }) => id === 'leftThigh' || id === 'leftShin',
    ),
    rightLeg: characterSegments.filter(
      ({ id }) => id === 'rightThigh' || id === 'rightShin',
    ),
  } satisfies Record<
    'leftArm' | 'rightArm' | 'leftLeg' | 'rightLeg',
    typeof characterSegments
  >;

  const renderGroup = (group: RenderGroupId) => {
    if (group === 'torso') {
      return (
        <polygon
          key={group}
          data-part="torso"
          className={isHighlighted('torso') ? 'highlighted' : undefined}
          points={pointsAttribute(positions, [
            'torsoTopLeft',
            'torsoTopRight',
            'torsoBottomRight',
            'torsoBottomLeft',
          ])}
        />
      );
    }
    if (group === 'neck') {
      return (
        <line
          key={group}
          data-part="neck"
          x1={p.neckBase.x}
          y1={p.neckBase.y}
          x2={p.headCenter.x}
          y2={p.headCenter.y}
          className={isHighlighted('neck') ? 'highlighted' : undefined}
        />
      );
    }
    if (group === 'head') {
      return (
        <circle
          key={group}
          data-part="head"
          cx={p.headCenter.x}
          cy={p.headCenter.y}
          r={headRadius}
          className={isHighlighted('head') ? 'highlighted' : undefined}
        />
      );
    }

    return (
      <g key={group} data-render-group={group}>
        {segmentsByGroup[group].map(({ id, from, to }) => (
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
  };

  return (
    <g
      data-testid={ghost ? 'ghost-pose' : 'character'}
      className={ghost ? 'poseGhost' : 'character'}
      aria-hidden="true"
    >
      {orderedRenderGroups(renderOrder).map(renderGroup)}
    </g>
  );
}
