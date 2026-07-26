import { fireEvent, render } from '@testing-library/react';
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
    const preview = callbacks.onPreviewPose.mock.calls.at(-1)?.[0];
    expect(preview.torso).toMatchObject({ x: 425, y: 365 });
    expect(callbacks.onCommitPose).toHaveBeenCalledTimes(1);
    expect(callbacks.onCommitPose.mock.calls[0][1]).toMatchObject({
      source: 'pointer',
      selectedPart: 'wholeBody',
    });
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
    expect(container.querySelector('[role="status"] text')).toHaveTextContent(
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
