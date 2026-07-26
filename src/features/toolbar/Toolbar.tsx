export interface ToolbarProps {
  canUndo: boolean;
  canRedo: boolean;
  zoom: number;
  onUndo(): void;
  onRedo(): void;
  onReset(): void;
  onZoomChange(zoom: number): void;
  onExport(format: 'png' | 'jpeg'): void;
  onTutorial(): void;
  onViewRecords?(): void;
  onFinish(): void;
}

export function Toolbar(props: ToolbarProps) {
  const setZoom = (zoom: number) =>
    props.onZoomChange(Math.min(2, Math.max(0.5, zoom)));
  return (
    <div role="toolbar" aria-label="姿勢編集ツール">
      <button
        type="button"
        disabled={!props.canUndo}
        onClick={props.onUndo}
        title="元に戻す (Ctrl+Z)"
      >
        Undo
      </button>
      <button
        type="button"
        disabled={!props.canRedo}
        onClick={props.onRedo}
        title="やり直す (Ctrl+Shift+Z)"
      >
        Redo
      </button>
      <button type="button" onClick={props.onReset}>
        姿勢をリセット
      </button>
      <div role="group" aria-label="ズーム">
        <button
          type="button"
          onClick={() => setZoom(props.zoom - 0.1)}
          disabled={props.zoom <= 0.5}
          aria-label="縮小"
        >
          −
        </button>
        <output aria-live="polite">{Math.round(props.zoom * 100)}%</output>
        <button
          type="button"
          onClick={() => setZoom(props.zoom + 0.1)}
          disabled={props.zoom >= 2}
          aria-label="拡大"
        >
          ＋
        </button>
        <button type="button" onClick={() => setZoom(1)}>
          全体表示
        </button>
      </div>
      <button type="button" onClick={() => props.onExport('png')}>
        PNG保存
      </button>
      <button type="button" onClick={() => props.onExport('jpeg')}>
        JPEG保存
      </button>
      <button type="button" onClick={props.onTutorial}>
        チュートリアル
      </button>
      <button type="button" onClick={() => props.onViewRecords?.()}>
        記録を見る
      </button>
      <button type="button" onClick={props.onFinish}>
        終了
      </button>
    </div>
  );
}
