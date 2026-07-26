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
    expect(
      screen.getByText('全身を描いてください。線の順序は自由です'),
    ).toBeInTheDocument();

    drawStroke(canvas);
    expect(
      screen.queryByText('全身を描いてください。線の順序は自由です'),
    ).not.toBeInTheDocument();
    expect(screen.getByText('1 本の線')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '1本戻す' }));
    expect(screen.getByText('0 本の線')).toBeInTheDocument();

    drawStroke(canvas);
    drawStroke(canvas, 20);
    fireEvent.click(screen.getByRole('button', { name: 'スケッチを消去' }));
    expect(screen.getByText('0 本の線')).toBeInTheDocument();
  });

  it('never applies recognition automatically', () => {
    const onApply = vi.fn();
    render(
      <SketchPanel
        basePose={basePose}
        recognizer={recognizer}
        onApplyCandidate={onApply}
      />,
    );
    drawStroke(screen.getByRole('img', { name: '全身スケッチ入力' }));
    fireEvent.click(screen.getByRole('button', { name: '認識する' }));

    expect(onApply).not.toHaveBeenCalled();
    expect(screen.getByText(/信頼度 50%/)).toHaveTextContent('認識が不確か');
    fireEvent.click(screen.getByRole('button', { name: 'この候補を適用' }));
    expect(onApply).toHaveBeenCalledWith(candidate);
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
