import { fireEvent, render } from '@testing-library/react';
import { useState } from 'react';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PoseEditorProps } from '../../src/contracts';
import { PoseEditor } from '../../src/editor';
import { standingPoseFixture } from '../fixtures/standingPose';

function renderEditor(overrides: Partial<PoseEditorProps> = {}) {
  const callbacks = {
    onPreviewPose: vi.fn(),
    onCommitPose: vi.fn(),
    onSelectionChange: vi.fn(),
    onConstraintFeedback: vi.fn(),
  };
  const result = render(
    <PoseEditor
      pose={standingPoseFixture}
      previewPose={null}
      highlightedParts={[]}
      zoom={1}
      {...callbacks}
      {...overrides}
    />,
  );
  const svg = result.getByTestId('pose-editor') as unknown as SVGSVGElement;
  Object.defineProperty(svg, 'getBoundingClientRect', {
    value: () => ({
      x: 0,
      y: 0,
      left: 0,
      top: 0,
      right: 800,
      bottom: 800,
      width: 800,
      height: 800,
      toJSON: () => ({}),
    }),
  });
  svg.setPointerCapture = vi.fn();
  svg.releasePointerCapture = vi.fn();
  return { ...result, svg, callbacks };
}

function renderControlledEditor() {
  const callbacks = {
    onPreviewPose: vi.fn(),
    onCommitPose: vi.fn(),
    onSelectionChange: vi.fn(),
    onConstraintFeedback: vi.fn(),
  };
  function Harness() {
    const [pose, setPose] = useState(standingPoseFixture);
    const [previewPose, setPreviewPose] = useState<typeof pose | null>(null);
    return (
      <PoseEditor
        pose={pose}
        previewPose={previewPose}
        highlightedParts={[]}
        zoom={1}
        onPreviewPose={(next) => {
          callbacks.onPreviewPose(next);
          setPreviewPose(next);
        }}
        onCommitPose={(next, meta) => {
          callbacks.onCommitPose(next, meta);
          setPose(next);
          setPreviewPose(null);
        }}
        onSelectionChange={callbacks.onSelectionChange}
        onConstraintFeedback={callbacks.onConstraintFeedback}
      />
    );
  }
  const result = render(<Harness />);
  const svg = result.getByTestId('pose-editor') as unknown as SVGSVGElement;
  Object.defineProperty(svg, 'getBoundingClientRect', {
    value: () => ({
      x: 0,
      y: 0,
      left: 0,
      top: 0,
      right: 800,
      bottom: 800,
      width: 800,
      height: 800,
      toJSON: () => ({}),
    }),
  });
  const capturedPointers = new Set<number>();
  svg.setPointerCapture = vi.fn((pointerId) => {
    capturedPointers.add(pointerId);
  });
  svg.hasPointerCapture = vi.fn((pointerId) => capturedPointers.has(pointerId));
  svg.releasePointerCapture = vi.fn((pointerId) => {
    capturedPointers.delete(pointerId);
  });
  return { ...result, svg, callbacks, capturedPointers };
}

function drag(
  container: HTMLElement,
  svg: SVGSVGElement,
  handle: string,
  from: [number, number],
  to: [number, number],
) {
  const target = container.querySelector(`[data-handle="${handle}"]`)!;
  fireEvent.pointerDown(target, {
    pointerId: 7,
    button: 0,
    clientX: from[0],
    clientY: from[1],
  });
  fireEvent.pointerMove(svg, {
    pointerId: 7,
    clientX: to[0],
    clientY: to[1],
  });
  fireEvent.pointerUp(svg, {
    pointerId: 7,
    button: 0,
    clientX: to[0],
    clientY: to[1],
  });
}

describe('pointer interaction', () => {
  it('clears the current selection when the empty canvas is pressed', () => {
    const { container, callbacks } = renderEditor();
    fireEvent.pointerDown(
      container.querySelector('[data-handle="joint:leftShoulder"]')!,
      { pointerId: 1, button: 0, clientX: 300, clientY: 300 },
    );
    expect(callbacks.onSelectionChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ kind: 'joint', joint: 'leftShoulder' }),
    );

    fireEvent.pointerDown(container.querySelector('.canvasBackground')!, {
      pointerId: 2,
      button: 0,
      clientX: 40,
      clientY: 40,
    });

    expect(callbacks.onSelectionChange).toHaveBeenLastCalledWith(null);
    expect(callbacks.onPreviewPose).toHaveBeenLastCalledWith(null);
  });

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

  beforeEach(() => {
    vi.stubGlobal(
      'requestAnimationFrame',
      vi.fn((callback: FrameRequestCallback) => {
        return window.setTimeout(() => callback(performance.now()), 0);
      }),
    );
    vi.stubGlobal('cancelAnimationFrame', vi.fn(clearTimeout));
  });

  it('previews torso translation and commits exactly once on release', () => {
    const { container, svg, callbacks } = renderEditor();
    drag(container, svg, 'torso', [400, 350], [425, 365]);

    expect(svg.setPointerCapture).toHaveBeenCalledWith(7);
    expect(callbacks.onPreviewPose).toHaveBeenCalled();
    const preview = callbacks.onPreviewPose.mock.calls[0][0];
    expect(preview.torso).toMatchObject({ x: 425, y: 365 });
    expect(callbacks.onCommitPose).toHaveBeenCalledTimes(1);
    expect(callbacks.onCommitPose.mock.calls[0][1]).toMatchObject({
      source: 'pointer',
      selectedPart: 'wholeBody',
    });
  });

  it('supports two consecutive drags of the same selected handle', () => {
    const { container, svg, callbacks, capturedPointers } =
      renderControlledEditor();

    drag(container, svg, 'segment:leftUpperArm', [580, 240], [520, 300]);
    drag(container, svg, 'segment:leftUpperArm', [520, 300], [470, 340]);

    expect(callbacks.onCommitPose).toHaveBeenCalledTimes(2);
    expect(svg.setPointerCapture).toHaveBeenCalledTimes(2);
    expect(svg.releasePointerCapture).toHaveBeenCalledTimes(2);
    expect(capturedPointers.size).toBe(0);
    expect(
      container.querySelector('[data-handle="segment:leftUpperArm"]'),
    ).toHaveAttribute('data-selected', 'true');
  });

  it('can drag a different handle immediately after a selected handle', () => {
    const { container, svg, callbacks } = renderControlledEditor();

    drag(container, svg, 'segment:leftUpperArm', [580, 240], [520, 300]);
    drag(container, svg, 'effector:rightFoot', [340, 710], [320, 680]);

    expect(callbacks.onCommitPose).toHaveBeenCalledTimes(2);
    expect(callbacks.onCommitPose.mock.calls[1][1].selectedPart).toBe(
      'rightFoot',
    );
  });

  it('keeps a selected handle usable after a click without movement', () => {
    const { container, svg, callbacks } = renderControlledEditor();

    drag(container, svg, 'segment:leftUpperArm', [580, 240], [580, 240]);
    drag(container, svg, 'segment:leftUpperArm', [580, 240], [520, 300]);

    expect(callbacks.onCommitPose).toHaveBeenCalledTimes(1);
    expect(callbacks.onCommitPose.mock.calls[0][1].selectedPart).toBe(
      'leftUpperArm',
    );
  });

  it('rotates from the torso surface outside the center handle', () => {
    const { container, svg, callbacks } = renderEditor();
    drag(container, svg, 'torsoSurface', [450, 350], [400, 400]);

    const committedPose = callbacks.onCommitPose.mock.calls[0][0];
    expect(committedPose.torso.x).toBe(standingPoseFixture.torso.x);
    expect(committedPose.torso.y).toBe(standingPoseFixture.torso.y);
    expect(committedPose.torso.rotation).toBeCloseTo(Math.PI / 2);
    expect(callbacks.onCommitPose.mock.calls[0][1]).toMatchObject({
      label: '胴体面をドラッグして回転',
      selectedPart: 'wholeBody',
    });
  });

  it('supports a touch-equivalent pointer on the wider arm target', () => {
    const { container, svg, callbacks } = renderEditor();
    const target = container.querySelector(
      '[data-handle="segment:leftUpperArm"]',
    )!;

    fireEvent.pointerDown(target, {
      pointerId: 12,
      pointerType: 'touch',
      button: 0,
      clientX: 580,
      clientY: 240,
    });
    fireEvent.pointerMove(svg, {
      pointerId: 12,
      pointerType: 'touch',
      clientX: 500,
      clientY: 320,
    });
    fireEvent.pointerUp(svg, {
      pointerId: 12,
      pointerType: 'touch',
      button: 0,
      clientX: 500,
      clientY: 320,
    });

    expect(svg.setPointerCapture).toHaveBeenCalledWith(12);
    expect(callbacks.onCommitPose).toHaveBeenCalledTimes(1);
    expect(callbacks.onCommitPose.mock.calls[0][1].selectedPart).toBe(
      'leftUpperArm',
    );
  });

  it.each([
    ['torsoRotation', [400, 188], [450, 240], 'wholeBody'],
    ['joint:leftShoulder', [580, 240], [480, 340], 'leftShoulder'],
    ['segment:leftUpperArm', [580, 240], [480, 340], 'leftUpperArm'],
    ['effector:leftHand', [700, 240], [680, 280], 'leftHand'],
  ] as const)(
    'maps %s to pose calculation and a typed commit',
    (handle, from, to, selectedPart) => {
      const { container, svg, callbacks } = renderEditor();
      drag(container, svg, handle, [...from], [...to]);

      expect(callbacks.onPreviewPose).toHaveBeenCalled();
      expect(callbacks.onCommitPose).toHaveBeenCalledTimes(1);
      expect(callbacks.onCommitPose.mock.calls[0][1].selectedPart).toBe(
        selectedPart,
      );
    },
  );

  it.each([
    ['joint:leftElbow', 'leftUpperArm'],
    ['joint:rightElbow', 'rightUpperArm'],
    ['joint:leftKnee', 'leftThigh'],
    ['joint:rightKnee', 'rightThigh'],
  ] as const)(
    'maps %s to its parent limb segment so the whole limb rotates',
    (handle, selectedPart) => {
      const { container, svg, callbacks } = renderEditor();
      drag(container, svg, handle, [500, 400], [450, 450]);

      expect(callbacks.onSelectionChange).toHaveBeenLastCalledWith({
        kind: 'segment',
        segment: selectedPart,
      });
      expect(callbacks.onCommitPose.mock.calls[0][1].selectedPart).toBe(
        selectedPart,
      );
    },
  );

  it('does not commit a zero-distance drag', () => {
    const { container, svg, callbacks } = renderEditor();
    drag(container, svg, 'torso', [400, 350], [400, 350]);

    expect(callbacks.onCommitPose).not.toHaveBeenCalled();
    expect(callbacks.onPreviewPose).toHaveBeenLastCalledWith(null);
  });

  it.each(['pointerCancel', 'lostPointerCapture'] as const)(
    'restores the controlled pose after %s',
    (eventName) => {
      const { container, svg, callbacks } = renderEditor();
      const target = container.querySelector('[data-handle="torso"]')!;
      fireEvent.pointerDown(target, {
        pointerId: 3,
        button: 0,
        clientX: 400,
        clientY: 350,
      });
      fireEvent.pointerMove(svg, {
        pointerId: 3,
        clientX: 420,
        clientY: 360,
      });
      fireEvent[eventName](svg, { pointerId: 3 });

      expect(callbacks.onPreviewPose).toHaveBeenLastCalledWith(null);
      expect(callbacks.onCommitPose).not.toHaveBeenCalled();
    },
  );

  it('releases capture on cancel and allows the same handle to drag again', () => {
    const { container, svg, callbacks, capturedPointers } =
      renderControlledEditor();
    const target = container.querySelector(
      '[data-handle="segment:leftUpperArm"]',
    )!;
    fireEvent.pointerDown(target, {
      pointerId: 7,
      button: 0,
      clientX: 580,
      clientY: 240,
    });
    fireEvent.pointerMove(svg, {
      pointerId: 7,
      clientX: 520,
      clientY: 300,
    });
    fireEvent.pointerCancel(svg, { pointerId: 7 });

    expect(capturedPointers.size).toBe(0);
    drag(container, svg, 'segment:leftUpperArm', [580, 240], [520, 300]);
    expect(callbacks.onCommitPose).toHaveBeenCalledTimes(1);
  });

  it('supports consecutive touch-equivalent drags', () => {
    const { container, svg, callbacks } = renderControlledEditor();
    const target = container.querySelector(
      '[data-handle="segment:leftUpperArm"]',
    )!;
    for (const [pointerId, from, to] of [
      [12, [580, 240], [520, 300]],
      [13, [520, 300], [470, 340]],
    ] as const) {
      fireEvent.pointerDown(target, {
        pointerId,
        pointerType: 'touch',
        button: 0,
        clientX: from[0],
        clientY: from[1],
      });
      fireEvent.pointerMove(svg, {
        pointerId,
        pointerType: 'touch',
        clientX: to[0],
        clientY: to[1],
      });
      fireEvent.pointerUp(svg, {
        pointerId,
        pointerType: 'touch',
        button: 0,
        clientX: to[0],
        clientY: to[1],
      });
    }

    expect(callbacks.onCommitPose).toHaveBeenCalledTimes(2);
  });

  it('cancels an active drag with Escape', () => {
    const { container, callbacks } = renderEditor();
    const target = container.querySelector('[data-handle="torso"]')!;
    fireEvent.pointerDown(target, {
      pointerId: 2,
      button: 0,
      clientX: 400,
      clientY: 350,
    });
    fireEvent.keyDown(window, { key: 'Escape' });

    expect(callbacks.onPreviewPose).toHaveBeenLastCalledWith(null);
    expect(callbacks.onCommitPose).not.toHaveBeenCalled();
  });

  it('shows a ghost and IK target while an effector drag is active', () => {
    const { container } = renderEditor();
    const target = container.querySelector(
      '[data-handle="effector:leftHand"]',
    )!;
    fireEvent.pointerDown(target, {
      pointerId: 9,
      button: 0,
      clientX: 700,
      clientY: 240,
    });

    expect(container.querySelector('[data-testid="ghost-pose"]')).toBeVisible();
    expect(container.querySelector('[data-testid="ik-guide"]')).toBeVisible();
    expect(container.querySelector('.editorStatusFixed')).toHaveTextContent(
      '左手をIKで移動',
    );
  });

  it('relaxes normal joint limits for pointer FK but preserves safety limits', () => {
    const nearLimit = {
      ...standingPoseFixture,
      joints: {
        ...standingPoseFixture.joints,
        neck: (69 * Math.PI) / 180,
      },
    };
    const constrained = renderEditor({ pose: nearLimit });
    drag(
      constrained.container,
      constrained.svg,
      'joint:neck',
      [500, 240],
      [400, 340],
    );
    expect(
      constrained.callbacks.onCommitPose.mock.calls[0][0].joints.neck,
    ).toBeCloseTo((70 * Math.PI) / 180);

    constrained.unmount();
    const relaxed = renderEditor({
      pose: nearLimit,
      constraintsEnabled: false,
    });
    drag(relaxed.container, relaxed.svg, 'joint:neck', [500, 240], [400, 340]);
    expect(
      relaxed.callbacks.onCommitPose.mock.calls[0][0].joints.neck,
    ).toBeCloseTo((159 * Math.PI) / 180);
    expect(
      Math.abs(relaxed.callbacks.onCommitPose.mock.calls[0][0].joints.neck),
    ).toBeLessThanOrEqual(2 * Math.PI);
  });
});
