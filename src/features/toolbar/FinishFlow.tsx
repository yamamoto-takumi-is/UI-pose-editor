import { useEffect, useRef, useState } from 'react';
import './toolbar.css';

export interface FinishFlowProps {
  open: boolean;
  onCancel(): void;
  onConfirm(): void;
}

export function FinishFlow({ open, onCancel, onConfirm }: FinishFlowProps) {
  const [finished, setFinished] = useState(false);
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) {
      setFinished(false);
      return;
    }
    cancelRef.current?.focus();
  }, [open]);

  if (!open) return null;
  if (finished) {
    return (
      <div className="finishedScreen" role="status" aria-live="assertive">
        <p>セッションを終了しました</p>
        <h2>タブを閉じてください</h2>
      </div>
    );
  }

  return (
    <div className="finishOverlay">
      <div
        className="finishDialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="finish-title"
        onKeyDown={(event) => {
          if (event.key === 'Escape') onCancel();
        }}
      >
        <h2 id="finish-title">セッションを終了しますか？</h2>
        <p>終了すると、この画面での編集は続けられません。</p>
        <div>
          <button ref={cancelRef} type="button" onClick={onCancel}>
            キャンセル
          </button>
          <button
            type="button"
            onClick={() => {
              onConfirm();
              setFinished(true);
            }}
          >
            終了する
          </button>
        </div>
      </div>
    </div>
  );
}
