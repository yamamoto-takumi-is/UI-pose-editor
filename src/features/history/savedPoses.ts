import type { PoseState } from '../../contracts';

export const SAVED_POSES_KEY = 'pose-canvas.saved-poses.v1';
export const SAVED_POSES_LIMIT = 8;

export interface SavedPose {
  readonly id: string;
  readonly version: 1;
  readonly pose: PoseState;
  readonly thumbnailSvg: string;
  readonly textureId: string;
  readonly savedAt: number;
  readonly label: string;
}

function isSavedPose(value: unknown): value is SavedPose {
  if (!value || typeof value !== 'object') return false;
  const item = value as Partial<SavedPose>;
  return (
    item.version === 1 &&
    typeof item.id === 'string' &&
    typeof item.label === 'string' &&
    typeof item.thumbnailSvg === 'string' &&
    item.thumbnailSvg.startsWith('<svg') &&
    typeof item.textureId === 'string' &&
    typeof item.savedAt === 'number' &&
    Number.isFinite(item.savedAt) &&
    !!item.pose &&
    item.pose.version === 1
  );
}

export function loadSavedPoses(
  storage: Pick<Storage, 'getItem'> = localStorage,
): SavedPose[] {
  try {
    const parsed: unknown = JSON.parse(
      storage.getItem(SAVED_POSES_KEY) ?? '[]',
    );
    return Array.isArray(parsed)
      ? parsed.filter(isSavedPose).slice(0, SAVED_POSES_LIMIT)
      : [];
  } catch {
    return [];
  }
}

export function persistSavedPoses(
  poses: readonly SavedPose[],
  storage: Pick<Storage, 'setItem'> = localStorage,
): void {
  storage.setItem(
    SAVED_POSES_KEY,
    JSON.stringify(poses.slice(0, SAVED_POSES_LIMIT)),
  );
}

export function addSavedPose(
  poses: readonly SavedPose[],
  pose: SavedPose,
  confirmDiscardOldest: () => boolean,
): SavedPose[] {
  if (poses.length >= SAVED_POSES_LIMIT && !confirmDiscardOldest())
    return [...poses];
  return [pose, ...poses].slice(0, SAVED_POSES_LIMIT);
}

export function removeSavedPose(
  poses: readonly SavedPose[],
  id: string,
  confirmDelete: () => boolean,
): SavedPose[] {
  return confirmDelete() ? poses.filter((pose) => pose.id !== id) : [...poses];
}
