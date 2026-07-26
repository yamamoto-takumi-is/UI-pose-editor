export interface GlobalToolbarProps {
  onTutorial(): void;
  onViewRecords(): void;
  onFinish(): void;
}

export function GlobalToolbar({
  onTutorial,
  onViewRecords,
  onFinish,
}: GlobalToolbarProps) {
  return (
    <div role="toolbar" aria-label="アプリ全体の操作">
      <button type="button" onClick={onTutorial}>
        チュートリアル
      </button>
      <button type="button" onClick={onViewRecords}>
        記録を見る
      </button>
      <button type="button" onClick={onFinish}>
        アプリを終了
      </button>
    </div>
  );
}
