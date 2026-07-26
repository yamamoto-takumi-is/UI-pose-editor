import { useEffect, useRef } from 'react';

export interface ResetDialogProps {
  open: boolean;
  onSaveAndReset(): void;
  onReset(): void;
  onCancel(): void;
}

export function ResetDialog({
  open,
  onSaveAndReset,
  onReset,
  onCancel,
}: ResetDialogProps) {
  const initialFocus = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (open) initialFocus.current?.focus();
  }, [open]);
  if (!open) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="reset-title"
      onKeyDown={(event) => {
        if (event.key === 'Escape') onCancel();
        if (event.key === 'Tab') {
          const buttons = Array.from(
            event.currentTarget.querySelectorAll('button'),
          );
          const current = buttons.indexOf(
            document.activeElement as HTMLButtonElement,
          );
          const next = event.shiftKey
            ? (current - 1 + buttons.length) % buttons.length
            : (current + 1) % buttons.length;
          event.preventDefault();
          buttons[next]?.focus();
        }
      }}
    >
      <h2 id="reset-title">姿勢をリセットしますか？</h2>
      <p>現在の姿勢は履歴に保存されていません。</p>
      <button ref={initialFocus} type="button" onClick={onSaveAndReset}>
        履歴に保存してリセット
      </button>
      <button type="button" onClick={onReset}>
        保存せずリセット
      </button>
      <button type="button" onClick={onCancel}>
        キャンセル
      </button>
    </div>
  );
}
