import type { BodyPartId, PoseCandidate } from '../../contracts';

export interface CandidateTrayProps {
  candidates: readonly PoseCandidate[];
  onPreview(
    pose: PoseCandidate['pose'] | null,
    parts: readonly BodyPartId[],
  ): void;
  onApply(candidate: PoseCandidate): void;
  onDismiss(): void;
}

export function CandidateTray({
  candidates,
  onPreview,
  onApply,
  onDismiss,
}: CandidateTrayProps) {
  const shown =
    candidates[0]?.source === 'sketch'
      ? candidates.slice(0, 1)
      : candidates.slice(0, 3);
  return (
    <section
      aria-label="姿勢候補"
      data-candidate-layout="horizontal"
      data-candidate-source={shown[0]?.source ?? 'unknown'}
    >
      {shown.map((candidate) => (
        <article
          key={candidate.id}
          tabIndex={0}
          onMouseEnter={() => onPreview(candidate.pose, candidate.changedParts)}
          onMouseLeave={() => onPreview(null, [])}
          onFocus={() => onPreview(candidate.pose, candidate.changedParts)}
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget))
              onPreview(null, []);
          }}
        >
          <p className="candidate-kind">
            {candidate.source === 'sketch' ? 'スケッチ候補' : '自然言語候補'}
          </p>
          <h3>{candidate.label}</h3>
          <p className="candidate-description">{candidate.description}</p>
          {candidate.warnings.length > 0 ? (
            <div className="candidate-warnings">
              {candidate.warnings.map((warning) => (
                <p className="candidate-warning" role="alert" key={warning}>
                  ⚠ {warning}
                </p>
              ))}
            </div>
          ) : null}
          <button type="button" onClick={() => onApply(candidate)}>
            適用
          </button>
        </article>
      ))}
      <button
        type="button"
        onClick={() => {
          onPreview(null, []);
          onDismiss();
        }}
      >
        閉じる（現状の人形姿勢）
      </button>
    </section>
  );
}
