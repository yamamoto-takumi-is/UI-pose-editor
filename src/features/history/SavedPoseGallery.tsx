import type { PoseState } from '../../contracts';
import type { SavedPose } from './savedPoses';

export interface SavedPoseGalleryProps {
  poses: readonly SavedPose[];
  selectedId: string | null;
  onPreview(pose: PoseState | null, id: string | null): void;
  onRestore(saved: SavedPose): void;
  onDelete(saved: SavedPose): void;
}

export function SavedPoseGallery({
  poses,
  selectedId,
  onPreview,
  onRestore,
  onDelete,
}: SavedPoseGalleryProps) {
  const selected = poses.find((pose) => pose.id === selectedId);
  return (
    <section aria-label="保存した姿勢">
      {poses.length === 0 && <p>保存した姿勢はありません。</p>}
      <div role="list">
        {poses.map((saved) => (
          <button
            role="listitem"
            type="button"
            key={saved.id}
            aria-pressed={saved.id === selectedId}
            onClick={() => onPreview(saved.pose, saved.id)}
          >
            <img
              src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(saved.thumbnailSvg)}`}
              alt=""
            />
            <span>{saved.label}</span>
          </button>
        ))}
      </div>
      <button
        type="button"
        disabled={!selected}
        onClick={() => selected && onRestore(selected)}
      >
        復元
      </button>
      <button
        type="button"
        disabled={!selected}
        onClick={() => selected && onDelete(selected)}
      >
        削除
      </button>
      <button
        type="button"
        disabled={!selected}
        onClick={() => onPreview(null, null)}
      >
        プレビューを閉じる
      </button>
    </section>
  );
}
