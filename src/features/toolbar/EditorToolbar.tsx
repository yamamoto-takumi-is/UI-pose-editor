export interface EditorToolbarProps {
  canUndo: boolean;
  canRedo: boolean;
  zoom: number;
  onUndo(): void;
  onRedo(): void;
  onReset(): void;
  onZoomChange(zoom: number): void;
}

export function EditorToolbar({
  canUndo,
  canRedo,
  zoom,
  onUndo,
  onRedo,
  onReset,
  onZoomChange,
}: EditorToolbarProps) {
  const setZoom = (nextZoom: number) =>
    onZoomChange(Math.min(2, Math.max(0.5, nextZoom)));

  return (
    <div role="toolbar" aria-label="人形の微調整">
      <button
        type="button"
        disabled={!canUndo}
        onClick={onUndo}
        title="元に戻す (Ctrl+Z)"
      >
        Undo
      </button>
      <button
        type="button"
        disabled={!canRedo}
        onClick={onRedo}
        title="やり直す (Ctrl+Shift+Z)"
      >
        Redo
      </button>
      <button type="button" onClick={onReset}>
        姿勢をリセット
      </button>
      <div role="group" aria-label="人形のズーム">
        <button
          type="button"
          onClick={() => setZoom(zoom - 0.1)}
          disabled={zoom <= 0.5}
          aria-label="縮小"
        >
          −
        </button>
        <output aria-live="polite">{Math.round(zoom * 100)}%</output>
        <button
          type="button"
          onClick={() => setZoom(zoom + 0.1)}
          disabled={zoom >= 2}
          aria-label="拡大"
        >
          ＋
        </button>
      </div>
    </div>
  );
}
