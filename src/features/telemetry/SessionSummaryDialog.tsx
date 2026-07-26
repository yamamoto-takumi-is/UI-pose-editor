import { downloadBlob } from '../export';
import type { SessionSummary, TelemetryRecorder } from './telemetry';

export interface SessionSummaryDialogProps {
  open: boolean;
  recorder: TelemetryRecorder;
  onClose(): void;
}

function saveText(text: string, type: string, filename: string) {
  downloadBlob(new Blob([text], { type }), filename);
}

export function SessionSummaryDialog({
  open,
  recorder,
  onClose,
}: SessionSummaryDialogProps) {
  if (!open) return null;
  const summary: SessionSummary = recorder.summary();
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="session-summary-title"
    >
      <h2 id="session-summary-title">セッション概要</h2>
      <dl>
        <dt>記録イベント</dt>
        <dd>{summary.eventCount}件</dd>
        <dt>記録時間</dt>
        <dd>{Math.round(summary.durationMs / 1000)}秒</dd>
      </dl>
      <button
        type="button"
        onClick={() =>
          saveText(recorder.toJSON(), 'application/json', 'pose-session.json')
        }
      >
        JSONを保存
      </button>
      <button
        type="button"
        onClick={() =>
          saveText(
            recorder.toCSV(),
            'text/csv;charset=utf-8',
            'pose-session.csv',
          )
        }
      >
        CSVを保存
      </button>
      <button type="button" onClick={onClose}>
        閉じる
      </button>
    </div>
  );
}
