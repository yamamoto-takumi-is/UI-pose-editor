import { fireEvent, render, screen } from '@testing-library/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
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
  beforeAll(() => {
    class TestPointerEvent extends MouseEvent {
      readonly pointerId: number;

      constructor(type: string, init: PointerEventInit = {}) {
        super(type, init);
        this.pointerId = init.pointerId ?? 0;
      }
    }
    vi.stubGlobal('PointerEvent', TestPointerEvent);
  });

  it('labels the editor and pointer-only handles in Japanese', () => {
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
      screen.getAllByRole('button', { name: '左上腕を回転' }),
    ).toHaveLength(2);
    screen.getAllByRole('button').forEach((handle) => {
      expect(handle).toHaveAttribute('tabindex', '-1');
      expect(handle).toHaveAccessibleName();
    });
    expect(
      document.querySelector('[data-handle="torsoSurface"]'),
    ).toHaveAttribute('aria-hidden', 'true');
  });

  it('exposes pointer selection through aria-pressed', () => {
    renderEditor();
    const torso = screen.getByRole('button', { name: '胴体を移動' });

    fireEvent.pointerDown(torso, { pointerId: 1, button: 0 });
    expect(torso).toHaveAttribute('aria-pressed', 'true');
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
      expect(handle).toHaveAttribute('aria-disabled', 'true');
    });
  });
});
