import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PoseEditor } from '../../src/editor';
import { standingPoseFixture } from '../fixtures/standingPose';

function renderEditor() {
  return render(
    <PoseEditor
      pose={standingPoseFixture}
      previewPose={null}
      highlightedParts={[]}
      zoom={1}
      onPreviewPose={vi.fn()}
      onCommitPose={vi.fn()}
      onSelectionChange={vi.fn()}
      onConstraintFeedback={vi.fn()}
    />,
  );
}

describe('PoseEditor accessibility', () => {
  it('labels the editor and every focusable handle in Japanese', () => {
    renderEditor();

    expect(
      screen.getByRole('application', {
        name: 'キャラクターのポーズ編集',
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: '胴体を移動' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: '左手をIKで移動' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: '左肘を回転' }),
    ).toBeInTheDocument();
    screen.getAllByRole('button').forEach((handle) => {
      expect(handle).toHaveAttribute('tabindex', '0');
      expect(handle).toHaveAccessibleName();
    });
    expect(
      document.querySelector('[data-handle="torsoSurface"]'),
    ).toHaveAttribute('aria-hidden', 'true');
  });

  it('exposes selection through aria-pressed and follows DOM tab order', () => {
    renderEditor();
    const torso = screen.getByRole('button', { name: '胴体を移動' });
    const rotation = screen.getByRole('button', { name: '胴体を回転' });

    fireEvent.focus(torso);
    expect(torso).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getAllByRole('button').indexOf(rotation)).toBeGreaterThan(
      screen.getAllByRole('button').indexOf(torso),
    );
  });

  it('removes disabled controls from the tab sequence', () => {
    render(
      <PoseEditor
        pose={standingPoseFixture}
        previewPose={null}
        highlightedParts={[]}
        zoom={1}
        disabled
        onPreviewPose={vi.fn()}
        onCommitPose={vi.fn()}
        onSelectionChange={vi.fn()}
        onConstraintFeedback={vi.fn()}
      />,
    );

    expect(screen.getByTestId('pose-editor')).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    screen.getAllByRole('button').forEach((handle) => {
      expect(handle).toHaveAttribute('tabindex', '-1');
    });
  });
});
