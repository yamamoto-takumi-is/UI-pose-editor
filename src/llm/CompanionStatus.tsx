import type { CompanionHealth } from '../contracts';
import styles from './llm.module.css';

export interface CompanionStatusProps {
  health: CompanionHealth | null;
  checking?: boolean;
  onRetry?(): void;
}

export function CompanionStatus({
  health,
  checking = false,
  onRetry,
}: CompanionStatusProps) {
  if (checking) {
    return (
      <p className={styles.status} role="status">
        Codex Companionを確認中…
      </p>
    );
  }
  if (health?.connected && health.codexAvailable) {
    return (
      <p className={styles.connected} role="status">
        Codex Companion接続済み
        {health.version ? `（${health.version}）` : ''}
      </p>
    );
  }
  return (
    <div className={styles.unavailable} role="status">
      <p>{health?.message ?? 'Codex Companion未接続'}</p>
      <p>
        自然言語機能を使うには、ローカルで
        <code>npm --prefix companion run build</code>
        の後に
        <code>npm --prefix companion start</code>
        を実行してください。ほかの編集機能はそのまま使えます。
      </p>
      {onRetry ? (
        <button type="button" onClick={onRetry}>
          再接続
        </button>
      ) : null}
    </div>
  );
}
