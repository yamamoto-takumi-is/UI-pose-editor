import { fireEvent, render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PoseEditor } from '../../src/editor';
import { standingPoseFixture } from '../fixtures/standingPose';

function setup() {
  const onCommitPose = vi.fn();
  const onSelectionChange = vi.fn();
  const result = render(
    <PoseEditor
      pose={standingPoseFixture}
      previewPose={null}
      highlightedParts={[]}
      zoom={1}
      onPreviewPose={vi.fn()}
      onCommitPose={onCommitPose}
      onSelectionChange={onSelectionChange}
      onConstraintFeedback={vi.fn()}
    />,
  );
  return { ...result, onCommitPose, onSelectionChange };
}

describe('keyboard interaction removal', () => {
  it('does not expose the editor or its body-part handles in the Tab order', () => {
    const { container, getByTestId } = setup();

    expect(getByTestId('pose-editor')).not.toHaveAttribute('tabindex');
    container.querySelectorAll('[data-handle]').forEach((handle) => {
      if (handle.getAttribute('data-pointer-only') !== 'true') {
        expect(handle).toHaveAttribute('tabindex', '-1');
      }
    });
  });

  it('does not apply arrow, Enter, or Space keyboard commands', () => {
    const { container, getByTestId, onCommitPose, onSelectionChange } = setup();
    const handle = container.querySelector('[data-handle="torso"]')!;

    fireEvent.keyDown(handle, { key: 'Enter' });
    fireEvent.keyDown(handle, { key: ' ' });
    fireEvent.keyDown(getByTestId('pose-editor'), { key: 'ArrowRight' });

    expect(onSelectionChange).not.toHaveBeenCalled();
    expect(onCommitPose).not.toHaveBeenCalled();
  });

  it('replaces keyboard instructions with front-to-back guidance', () => {
    const { queryByText, getByText } = setup();

    expect(
      queryByText(/Tabで部位を選択|矢印キーで調整|Shift併用/),
    ).not.toBeInTheDocument();
    expect(
      getByText('最後に選択した部位が最前面に表示されます'),
    ).toBeInTheDocument();
  });
});
