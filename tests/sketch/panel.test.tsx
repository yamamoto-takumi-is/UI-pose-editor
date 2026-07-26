import { fireEvent, render, screen } from '@testing-library/react';
import { vi } from 'vitest';
import type { SketchRecognizer } from '../../src/contracts';
import { SketchPanel } from '../../src/sketch';
import { RecognitionOverlay } from '../../src/sketch/RecognitionOverlay';
import { mapClientPointToViewBox } from '../../src/sketch/useStrokeCapture';
import { basePose } from './fixtures/basePose';

const candidate = {
  id: 'candidate',
  source: 'sketch' as const,
  label: '候補',
  description: 'テスト候補',
  pose: basePose,
  changedParts: ['torso'] as const,
  confidence: 0.5,
  warnings: ['確認が必要です'],
};

const recognizer: SketchRecognizer = {
  recognize: vi.fn(() => ({
    candidates: [candidate],
    overlay: [],
    warnings: [],
  })),
};

const emptyRecognitionResult = {
  candidates: [],
  overlay: [],
  warnings: [],
};

function drawStroke(canvas: HTMLElement, offset = 0) {
  fireEvent.pointerDown(canvas, {
    pointerId: 1,
    button: 0,
    clientX: 20 + offset,
    clientY: 30,
  });
  fireEvent.pointerMove(canvas, {
    pointerId: 1,
    clientX: 80 + offset,
    clientY: 100,
  });
  fireEvent.pointerUp(canvas, {
    pointerId: 1,
    clientX: 80 + offset,
    clientY: 100,
  });
}

describe('SketchPanel', () => {
  it('exposes stable recognition overlay identifiers for browser checks', () => {
    const { container } = render(
      <svg>
        <RecognitionOverlay
          items={[
            {
              kind: 'point',
              id: 'neck-anchor',
              label: '首',
              point: { x: 180, y: 100 },
            },
          ]}
        />
      </svg>,
    );

    expect(
      container.querySelector('[data-overlay-id="neck-anchor"]'),
    ).toBeInTheDocument();
  });

  it('moves colliding labels and draws leader lines', () => {
    const { container } = render(
      <svg>
        <RecognitionOverlay
          items={[
            { kind: 'point', id: 'a', label: '首', point: { x: 180, y: 100 } },
            {
              kind: 'point',
              id: 'b',
              label: '左肩',
              point: { x: 181, y: 101 },
            },
            {
              kind: 'point',
              id: 'c',
              label: '右肩',
              point: { x: 182, y: 102 },
            },
          ]}
        />
      </svg>,
    );
    const labels = [
      ...container.querySelectorAll<SVGTextElement>('[data-overlay-label]'),
    ];
    expect(
      new Set(
        labels.map(
          (label) => `${label.getAttribute('x')}:${label.getAttribute('y')}`,
        ),
      ).size,
    ).toBe(3);
    expect(container.querySelectorAll('[data-overlay-leader]')).toHaveLength(3);
  });

  it('shows one component-based full-body guide', () => {
    const { container } = render(
      <SketchPanel basePose={basePose} onApplyCandidate={() => undefined} />,
    );
    const canvas = screen.getByRole('img', { name: '全身スケッチ入力' });
    const guide = canvas.querySelector('g[aria-hidden="true"]')!;

    expect(guide.querySelectorAll('polygon')).toHaveLength(1);
    expect(guide.querySelectorAll('polyline')).toHaveLength(4);
    expect(guide.querySelectorAll('circle')).toHaveLength(5);
    expect(container.querySelector('rect')).not.toBeInTheDocument();
  });

  it('hides initial instructions after input and supports undo and clear', () => {
    render(
      <SketchPanel basePose={basePose} onApplyCandidate={() => undefined} />,
    );
    const canvas = screen.getByRole('img', { name: '全身スケッチ入力' });
    expect(screen.getByText('全身を描いてください')).toBeInTheDocument();
    expect(
      screen.getByText('全身をかかないとうまく認識されないので注意'),
    ).toBeInTheDocument();

    drawStroke(canvas);
    expect(screen.queryByText('全身を描いてください')).not.toBeInTheDocument();
    expect(screen.getByText('1 本の線')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '1本戻す' }));
    expect(screen.getByText('0 本の線')).toBeInTheDocument();

    drawStroke(canvas);
    drawStroke(canvas, 20);
    fireEvent.click(screen.getByRole('button', { name: 'スケッチを消去' }));
    expect(screen.getByText('0 本の線')).toBeInTheDocument();
  });

  it('keeps apply disabled until recognition and applies the primary candidate', () => {
    const onApply = vi.fn();
    const onRecognition = vi.fn();
    render(
      <SketchPanel
        basePose={basePose}
        recognizer={recognizer}
        onApplyCandidate={onApply}
        onRecognition={onRecognition}
      />,
    );
    const applyButton = screen.getByRole('button', { name: '適用する' });
    expect(applyButton).toBeDisabled();

    drawStroke(screen.getByRole('img', { name: '全身スケッチ入力' }));
    fireEvent.click(screen.getByRole('button', { name: '認識する' }));

    expect(onApply).not.toHaveBeenCalled();
    expect(applyButton).toBeEnabled();
    expect(screen.queryByText(/信頼度 50%/)).not.toBeInTheDocument();

    fireEvent.click(applyButton);
    expect(onApply).toHaveBeenCalledWith(candidate);
    expect(onRecognition).toHaveBeenLastCalledWith(emptyRecognitionResult);
    expect(applyButton).toBeDisabled();
  });

  it('previews the primary candidate only while apply is hovered or focused', () => {
    const onPreview = vi.fn();
    render(
      <SketchPanel
        basePose={basePose}
        recognizer={recognizer}
        onPreviewCandidate={onPreview}
        onApplyCandidate={() => undefined}
      />,
    );
    drawStroke(screen.getByRole('img', { name: '全身スケッチ入力' }));
    fireEvent.click(screen.getByRole('button', { name: '認識する' }));
    const applyButton = screen.getByRole('button', { name: '適用する' });

    fireEvent.mouseEnter(applyButton);
    expect(onPreview).toHaveBeenLastCalledWith(candidate);
    fireEvent.mouseLeave(applyButton);
    expect(onPreview).toHaveBeenLastCalledWith(null);

    fireEvent.focus(applyButton);
    expect(onPreview).toHaveBeenLastCalledWith(candidate);
    fireEvent.blur(applyButton);
    expect(onPreview).toHaveBeenLastCalledWith(null);
  });

  it('clears a preview before re-recognition, undo, and clear', () => {
    const onPreview = vi.fn();
    const onRecognition = vi.fn();
    render(
      <SketchPanel
        basePose={basePose}
        recognizer={recognizer}
        onPreviewCandidate={onPreview}
        onApplyCandidate={() => undefined}
        onRecognition={onRecognition}
      />,
    );
    const canvas = screen.getByRole('img', { name: '全身スケッチ入力' });
    const recognizeButton = screen.getByRole('button', { name: '認識する' });
    drawStroke(canvas);
    fireEvent.click(recognizeButton);
    const applyButton = screen.getByRole('button', { name: '適用する' });
    fireEvent.mouseEnter(applyButton);

    fireEvent.click(recognizeButton);
    expect(onPreview).toHaveBeenLastCalledWith(null);

    fireEvent.mouseEnter(applyButton);
    fireEvent.click(screen.getByRole('button', { name: '1本戻す' }));
    expect(onPreview).toHaveBeenLastCalledWith(null);
    expect(onRecognition).toHaveBeenLastCalledWith(emptyRecognitionResult);

    drawStroke(canvas);
    fireEvent.click(recognizeButton);
    fireEvent.mouseEnter(applyButton);
    fireEvent.click(screen.getByRole('button', { name: 'スケッチを消去' }));
    expect(onPreview).toHaveBeenLastCalledWith(null);
    expect(onRecognition).toHaveBeenLastCalledWith(emptyRecognitionResult);
  });

  it('does not recognize while another candidate source is unresolved', () => {
    const guardedRecognizer: SketchRecognizer = {
      recognize: vi.fn(),
    };
    const onBeforeRecognize = vi.fn(() => false);
    render(
      <SketchPanel
        basePose={basePose}
        recognizer={guardedRecognizer}
        onBeforeRecognize={onBeforeRecognize}
        onApplyCandidate={() => undefined}
      />,
    );

    drawStroke(screen.getByRole('img', { name: '全身スケッチ入力' }));
    fireEvent.click(screen.getByRole('button', { name: '認識する' }));

    expect(onBeforeRecognize).toHaveBeenCalledTimes(1);
    expect(guardedRecognizer.recognize).not.toHaveBeenCalled();
  });

  it('captures points with the SVG meet transform on a wide canvas', () => {
    expect(
      mapClientPointToViewBox(
        { x: 180, y: 0 },
        { left: 0, top: 0, width: 720, height: 420 },
        { x: 0, y: 0, width: 360, height: 420 },
      ),
    ).toEqual({ x: 0, y: 0 });
    expect(
      mapClientPointToViewBox(
        { x: 540, y: 420 },
        { left: 0, top: 0, width: 720, height: 420 },
        { x: 0, y: 0, width: 360, height: 420 },
      ),
    ).toEqual({ x: 360, y: 420 });
  });
});
