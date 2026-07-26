import type { EditorSelection, JointPositions, Point } from '../contracts';

const effectorBase = {
  leftHand: 'leftShoulder',
  rightHand: 'rightShoulder',
  leftFoot: 'leftHip',
  rightFoot: 'rightHip',
} as const;

export function InteractionLayer({
  selection,
  positions,
  ikTarget,
}: {
  selection: EditorSelection | null;
  positions: JointPositions;
  ikTarget: Point | null;
}) {
  if (selection?.kind !== 'effector' || !ikTarget) return null;
  const base = positions.points[effectorBase[selection.effector]];
  return (
    <g
      className="ikGuide"
      data-testid="ik-guide"
      aria-label="IK目標"
      role="img"
    >
      <line x1={base.x} y1={base.y} x2={ikTarget.x} y2={ikTarget.y} />
      <circle cx={ikTarget.x} cy={ikTarget.y} r="12" />
      <line
        x1={ikTarget.x - 18}
        y1={ikTarget.y}
        x2={ikTarget.x + 18}
        y2={ikTarget.y}
      />
      <line
        x1={ikTarget.x}
        y1={ikTarget.y - 18}
        x2={ikTarget.x}
        y2={ikTarget.y + 18}
      />
    </g>
  );
}
