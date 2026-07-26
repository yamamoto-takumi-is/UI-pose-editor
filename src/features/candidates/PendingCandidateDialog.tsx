export interface PendingCandidateDialogProps {
  open: boolean;
  message: string;
  onClose(): void;
}

export function PendingCandidateDialog({
  open,
  message,
  onClose,
}: PendingCandidateDialogProps) {
  if (!open) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pending-candidate-title"
    >
      <h2 id="pending-candidate-title">候補を先に確認してください</h2>
      <p>{message}</p>
      <button type="button" onClick={onClose}>
        閉じる
      </button>
    </div>
  );
}
