export interface TelemetryConsentProps {
  onDecision(consented: boolean, includePromptText: boolean): void;
}

export function TelemetryConsent({ onDecision }: TelemetryConsentProps) {
  return (
    <form
      aria-label="操作ログの同意"
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        onDecision(true, data.get('includePrompt') === 'on');
      }}
    >
      <p>
        匿名の操作記録を記録してもよろしいでしょうか？外部には送信せず、この端末だけに保存します。
      </p>
      <label>
        <input name="includePrompt" type="checkbox" defaultChecked />
        自然言語の入力本文も記録する
      </label>
      <button type="submit">同意する</button>
      <button type="button" onClick={() => onDecision(false, false)}>
        記録しない
      </button>
    </form>
  );
}
