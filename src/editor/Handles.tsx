import type { EditorSelection, JointPositions } from '../contracts';
import {
  characterSegments,
  effectorHandle,
  effectorIds,
  jointHandle,
  jointIds,
  jointPoint,
  segmentHandle,
  torsoHandle,
  torsoRotationHandle,
  torsoSurfaceHandle,
  type HandleDefinition,
} from './hitTargets';

interface HandlesProps {
  positions: JointPositions;
  selection: EditorSelection | null;
  disabled: boolean;
  onSelectionChange(selection: EditorSelection): void;
}

function isSelected(
  selection: EditorSelection | null,
  handle: HandleDefinition,
) {
  return JSON.stringify(selection) === JSON.stringify(handle.selection);
}

function HandleGroup({
  handle,
  selection,
  disabled,
  onSelectionChange,
  children,
}: HandlesProps & {
  handle: HandleDefinition;
  children: React.ReactNode;
}) {
  const selected = isSelected(selection, handle);
  return (
    <g
      role="button"
      tabIndex={disabled ? -1 : 0}
      aria-label={handle.label}
      aria-pressed={selected}
      data-handle={handle.id}
      data-selected={selected || undefined}
      className="handleGroup"
      onFocus={() => onSelectionChange(handle.selection)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          onSelectionChange(handle.selection);
        }
      }}
    >
      {children}
    </g>
  );
}

export function Handles(props: HandlesProps) {
  const { positions } = props;
  const p = positions.points;
  const rotationPoint = {
    x: (p.torsoTopLeft.x + p.torsoTopRight.x) / 2,
    y: (p.torsoTopLeft.y + p.torsoTopRight.y) / 2 - 52,
  };

  return (
    <>
      <g
        className="visibleHandles"
        data-testid="visible-handles"
        data-export-exclude="true"
      >
        <line
          x1={p.neckBase.x}
          y1={p.neckBase.y}
          x2={rotationPoint.x}
          y2={rotationPoint.y}
          className="rotationStem"
          aria-hidden="true"
        />
        <circle
          cx={rotationPoint.x}
          cy={rotationPoint.y}
          r="9"
          aria-hidden="true"
        />
        {jointIds.map((joint) => (
          <circle
            key={joint}
            cx={p[jointPoint[joint]].x}
            cy={p[jointPoint[joint]].y}
            r="7"
            data-visible-handle={joint}
            aria-hidden="true"
          />
        ))}
        {effectorIds.map((effector) => (
          <rect
            key={effector}
            x={p[effector].x - 7}
            y={p[effector].y - 7}
            width="14"
            height="14"
            rx="2"
            data-visible-handle={effector}
            aria-hidden="true"
          />
        ))}
      </g>

      <g
        className="hitTargets"
        data-testid="hit-targets"
        data-export-exclude="true"
      >
        <g
          data-handle={torsoSurfaceHandle.id}
          data-pointer-only="true"
          aria-hidden="true"
          className="handleGroup"
        >
          <polygon
            points={[
              p.torsoTopLeft,
              p.torsoTopRight,
              p.torsoBottomRight,
              p.torsoBottomLeft,
            ]
              .map((point) => `${point.x},${point.y}`)
              .join(' ')}
            className="torsoSurfaceHitArea"
          />
        </g>
        <HandleGroup handle={segmentHandle('head')} {...props}>
          <circle
            cx={p.headCenter.x}
            cy={p.headCenter.y}
            r="24"
            className="hitArea"
          />
        </HandleGroup>
        {characterSegments.map(({ id, from, to }) => (
          <HandleGroup key={id} handle={segmentHandle(id)} {...props}>
            <line
              x1={p[from].x}
              y1={p[from].y}
              x2={p[to].x}
              y2={p[to].y}
              strokeWidth={id.includes('Arm') ? 52 : 40}
              className={id.includes('Arm') ? 'hitLine armHitLine' : 'hitLine'}
            />
          </HandleGroup>
        ))}
        <HandleGroup handle={torsoHandle} {...props}>
          <circle
            cx={p.torsoCenter.x}
            cy={p.torsoCenter.y}
            r="28"
            className="hitArea"
          />
        </HandleGroup>
        <HandleGroup handle={torsoRotationHandle} {...props}>
          <circle
            cx={rotationPoint.x}
            cy={rotationPoint.y}
            r="22"
            className="hitArea"
          />
        </HandleGroup>
        {effectorIds.map((effector) => (
          <HandleGroup
            key={effector}
            handle={effectorHandle(effector)}
            {...props}
          >
            <circle
              cx={p[effector].x}
              cy={p[effector].y}
              r="22"
              className="hitArea"
            />
          </HandleGroup>
        ))}
        {jointIds.map((joint) => (
          <HandleGroup key={joint} handle={jointHandle(joint)} {...props}>
            <circle
              cx={p[jointPoint[joint]].x}
              cy={p[jointPoint[joint]].y}
              r="22"
              className="hitArea"
            />
          </HandleGroup>
        ))}
      </g>
    </>
  );
}
