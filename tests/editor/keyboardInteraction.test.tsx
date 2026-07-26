import { fireEvent, render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { PoseEditorProps, PoseState } from '../../src/contracts';
import { PoseEditor } from '../../src/editor';
import { standingPoseFixture } from '../fixtures/standingPose';

function setup(overrides: Partial<PoseEditorProps> = {}) {
  const onCommitPose = vi.fn();
  const onSelectionChange = vi.fn();
  const onPreviewPose = vi.fn();
  const onConstraintFeedback = vi.fn();
  const result = render(
    <>
      <input aria-label="外部テキスト入力" />
      <PoseEditor
        pose={standingPoseFixture}
        previewPose={null}
        highlightedParts={[]}
        zoom={1}
        onPreviewPose={onPreviewPose}
        onCommitPose={onCommitPose}
        onSelectionChange={onSelectionChange}
        onConstraintFeedback={onConstraintFeedback}
        {...overrides}
      />
    </>,
  );
  return {
    ...result,
    svg: result.getByTestId('pose-editor'),
    onCommitPose,
    onSelectionChange,
    onPreviewPose,
    onConstraintFeedback,
  };
}

describe('keyboard interaction', () => {
  it('moves the selected torso by 2 units and by 10 with Shift', () => {
    const { container, svg, onCommitPose } = setup();
    fireEvent.focus(container.querySelector('[data-handle="torso"]')!);
    fireEvent.keyDown(svg, { key: 'ArrowRight' });
    fireEvent.keyDown(svg, { key: 'ArrowDown', shiftKey: true });

    expect(onCommitPose).toHaveBeenCalledTimes(2);
    expect(onCommitPose.mock.calls[0][0].torso.x).toBe(402);
    expect(onCommitPose.mock.calls[1][0].torso.y).toBe(360);
    expect(onCommitPose.mock.calls[0][1].source).toBe('keyboard');
  });

  it('rotates a selected joint by 1 degree and 5 degrees', () => {
    const { container, svg, onCommitPose } = setup();
    fireEvent.focus(
      container.querySelector('[data-handle="joint:leftShoulder"]')!,
    );
    fireEvent.keyDown(svg, { key: 'ArrowRight' });
    fireEvent.keyDown(svg, { key: 'ArrowLeft', shiftKey: true });

    expect(onCommitPose.mock.calls[0][0].joints.leftShoulder).toBeCloseTo(
      Math.PI / 180,
    );
    expect(onCommitPose.mock.calls[1][0].joints.leftShoulder).toBeCloseTo(
      (-5 * Math.PI) / 180,
    );
  });

  it('moves an effector through IK and clears selection with Escape', () => {
    const { container, svg, onCommitPose, onSelectionChange } = setup();
    fireEvent.focus(
      container.querySelector('[data-handle="effector:leftHand"]')!,
    );
    fireEvent.keyDown(svg, { key: 'ArrowDown' });
    fireEvent.keyDown(svg, { key: 'Escape' });

    expect(onCommitPose).toHaveBeenCalledTimes(1);
    expect(onCommitPose.mock.calls[0][1].selectedPart).toBe('leftHand');
    expect(onSelectionChange).toHaveBeenLastCalledWith(null);
  });

  it('does not handle keys while an external text field is focused', () => {
    const { getByLabelText, onCommitPose } = setup();
    const input = getByLabelText('外部テキスト入力');
    input.focus();
    fireEvent.keyDown(input, { key: 'ArrowRight' });

    expect(onCommitPose).not.toHaveBeenCalled();
  });

  it('uses normal joint limits by default and relaxes them when requested', () => {
    const nearLimit: PoseState = {
      ...standingPoseFixture,
      joints: {
        ...standingPoseFixture.joints,
        neck: (69 * Math.PI) / 180,
      },
    };
    const constrained = setup({ pose: nearLimit });
    fireEvent.focus(
      constrained.container.querySelector('[data-handle="joint:neck"]')!,
    );
    fireEvent.keyDown(constrained.svg, {
      key: 'ArrowRight',
      shiftKey: true,
    });
    expect(constrained.onCommitPose.mock.calls[0][0].joints.neck).toBeCloseTo(
      (70 * Math.PI) / 180,
    );

    constrained.unmount();
    const relaxed = setup({
      pose: nearLimit,
      constraintsEnabled: false,
    });
    fireEvent.focus(
      relaxed.container.querySelector('[data-handle="joint:neck"]')!,
    );
    fireEvent.keyDown(relaxed.svg, {
      key: 'ArrowRight',
      shiftKey: true,
    });
    expect(relaxed.onCommitPose.mock.calls[0][0].joints.neck).toBeCloseTo(
      (74 * Math.PI) / 180,
    );
  });

  it('keeps the ±2π safety limit when normal constraints are disabled', () => {
    const nearSafetyLimit: PoseState = {
      ...standingPoseFixture,
      joints: {
        ...standingPoseFixture.joints,
        neck: 2 * Math.PI - Math.PI / 180,
      },
    };
    const { container, svg, onCommitPose, onConstraintFeedback } = setup({
      pose: nearSafetyLimit,
      constraintsEnabled: false,
    });
    fireEvent.focus(container.querySelector('[data-handle="joint:neck"]')!);
    fireEvent.keyDown(svg, { key: 'ArrowRight', shiftKey: true });

    expect(onCommitPose.mock.calls[0][0].joints.neck).toBeCloseTo(2 * Math.PI);
    expect(onConstraintFeedback).toHaveBeenCalledWith(
      expect.objectContaining({ active: true }),
    );
  });
});
