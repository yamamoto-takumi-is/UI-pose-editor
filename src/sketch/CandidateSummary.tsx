import type { PoseCandidate } from '../contracts';
import styles from './sketch.module.css';

export interface CandidateSummaryProps {
  candidates: readonly PoseCandidate[];
  onPreview(candidate: PoseCandidate | null): void;
  onApply(candidate: PoseCandidate): void;
}

export function CandidateSummary({
  candidates,
  onPreview,
  onApply,
}: CandidateSummaryProps) {
  return (
    <div className={styles.candidates} aria-label="スケッチ認識候補">
      {candidates.map((candidate) => {
        const confidence = candidate.confidence ?? 0;
        return (
          <article
            key={candidate.id}
            className={styles.candidate}
            onMouseEnter={() => onPreview(candidate)}
            onMouseLeave={() => onPreview(null)}
            onFocus={() => onPreview(candidate)}
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget)) {
                onPreview(null);
              }
            }}
          >
            <h4>{candidate.label}</h4>
            <p>{candidate.description}</p>
            <p className={confidence < 0.55 ? styles.lowConfidence : undefined}>
              信頼度 {Math.round(confidence * 100)}%
              {confidence < 0.55 ? ' — 認識が不確か' : ''}
            </p>
            {candidate.warnings.length > 0 && (
              <ul className={styles.warnings}>
                {candidate.warnings.map((warning) => (
                  <li key={warning}>⚠ {warning}</li>
                ))}
              </ul>
            )}
            <button type="button" onClick={() => onApply(candidate)}>
              この候補を適用
            </button>
          </article>
        );
      })}
    </div>
  );
}
