import { fireEvent, render, screen } from '@testing-library/react';
import {
  HISTORY_LIMIT,
  ResetDialog,
  SavedPoseGallery,
  addSavedPose,
  createPoseHistory,
  hasUnsavedPose,
  loadSavedPoses,
  poseHistoryReducer,
  type SavedPose,
} from '../../../src/features';
import { pose } from '../testPose';

function transaction(index: number) {
  return {
    id: String(index),
    before: pose(index),
    after: pose(index + 1),
    source: 'pointer' as const,
    label: 'move',
    timestamp: index,
  };
}

test('undo/redo branches and limits committed transactions', () => {
  let state = createPoseHistory(pose(0));
  for (let index = 0; index < HISTORY_LIMIT + 5; index += 1) {
    state = poseHistoryReducer(state, {
      type: 'commit',
      transaction: transaction(index),
    });
  }
  expect(state.past).toHaveLength(HISTORY_LIMIT);
  state = poseHistoryReducer(state, { type: 'undo' });
  expect(state.future).toHaveLength(1);
  state = poseHistoryReducer(state, { type: 'redo' });
  expect(state.future).toHaveLength(0);
  state = poseHistoryReducer(state, { type: 'undo' });
  state = poseHistoryReducer(state, {
    type: 'commit',
    transaction: transaction(200),
  });
  expect(state.future).toHaveLength(0);
});

test('saved poses ignore corrupt versions and confirm overflow', () => {
  const valid: SavedPose = {
    id: 'one',
    version: 1,
    pose: pose(),
    thumbnailSvg: '<svg />',
    textureId: 'paper',
    savedAt: 1,
    label: 'one',
  };
  const storage = {
    getItem: () => JSON.stringify([valid, { ...valid, version: 2 }]),
  };
  expect(loadSavedPoses(storage)).toEqual([valid]);
  expect(
    addSavedPose(Array(8).fill(valid), { ...valid, id: 'new' }, () => false),
  ).toHaveLength(8);
  expect(hasUnsavedPose(pose(2), pose(0), pose(1))).toBe(true);
});

test('saved pose thumbnails only preview and require the explicit apply button', () => {
  const saved: SavedPose = {
    id: 'saved-one',
    version: 1,
    pose: pose(),
    thumbnailSvg: '<svg />',
    textureId: 'paper',
    savedAt: 1,
    label: '姿勢 1',
  };
  const preview = vi.fn();
  const restore = vi.fn();
  render(
    <SavedPoseGallery
      poses={[saved]}
      selectedId={saved.id}
      onPreview={preview}
      onRestore={restore}
      onDelete={vi.fn()}
    />,
  );

  fireEvent.click(screen.getByRole('listitem'));
  expect(preview).toHaveBeenCalledWith(saved.pose, saved.id);
  expect(restore).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'この候補を右に適用' }));
  expect(restore).toHaveBeenCalledWith(saved);
  expect(
    screen.queryByRole('button', { name: 'プレビューを閉じる' }),
  ).not.toBeInTheDocument();
});

test('reset dialog exposes three choices, traps focus, and cancels with Escape', () => {
  const cancel = vi.fn();
  render(
    <ResetDialog
      open
      onSaveAndReset={vi.fn()}
      onReset={vi.fn()}
      onCancel={cancel}
    />,
  );
  expect(
    screen.getByRole('button', { name: '履歴に保存してリセット' }),
  ).toHaveFocus();
  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
  expect(cancel).toHaveBeenCalled();
  expect(screen.getAllByRole('button')).toHaveLength(3);
});
