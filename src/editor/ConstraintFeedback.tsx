import type { ConstraintFeedback as Feedback } from '../contracts';

export function ConstraintFeedback({
  feedback,
  x = 28,
  y = 75,
}: {
  feedback: Feedback;
  x?: number;
  y?: number;
}) {
  if (!feedback.active) return null;
  const message = feedback.violations[0]?.message ?? '可動範囲の端に達しました';
  return (
    <g
      className="constraintFeedback"
      role="status"
      aria-live="polite"
      data-testid="constraint-feedback"
    >
      <text x={x} y={y}>
        ⚠ {message}
      </text>
    </g>
  );
}
