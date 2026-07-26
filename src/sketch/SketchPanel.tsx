import { useState } from 'react';
import type {
  PoseCandidate,
  PoseState,
  SketchRecognitionResult,
  SketchRecognizer,
} from '../contracts';
import { SketchCanvas } from './SketchCanvas';
import { sketchRecognizer } from './recognizer';
import styles from './sketch.module.css';
import { useStrokeCapture } from './useStrokeCapture';

export interface SketchPanelProps {
  basePose: PoseState;
  recognizer?: SketchRecognizer;
  showCandidateSummary?: boolean;
  onBeforeRecognize?(): boolean;
  onPreviewCandidate?(candidate: PoseCandidate | null): void;
  onApplyCandidate(candidate: PoseCandidate): void;
  onRecognition?(result: SketchRecognitionResult): void;
}

const emptyResult: SketchRecognitionResult = {
  candidates: [],
  overlay: [],
  warnings: [],
};

export function SketchPanel({
  basePose,
  recognizer = sketchRecognizer,
  onBeforeRecognize,
  onPreviewCandidate = () => undefined,
  onApplyCandidate,
  onRecognition,
}: SketchPanelProps) {
  const capture = useStrokeCapture();
  const [result, setResult] = useState<SketchRecognitionResult>(emptyResult);
  const primaryCandidate = result.candidates[0] ?? null;

  const resetResult = () => {
    setResult(emptyResult);
    onPreviewCandidate(null);
    onRecognition?.(emptyResult);
  };

  const recognize = () => {
    onPreviewCandidate(null);
    if (onBeforeRecognize && !onBeforeRecognize()) return;
    const recognition = recognizer.recognize(capture.strokes, basePose);
    setResult(recognition);
    onRecognition?.(recognition);
  };

  const previewPrimaryCandidate = () => {
    if (primaryCandidate) onPreviewCandidate(primaryCandidate);
  };

  const applyPrimaryCandidate = () => {
    if (!primaryCandidate) return;
    onApplyCandidate(primaryCandidate);
    resetResult();
  };

  return (
    <section className={styles.panel} aria-labelledby="sketch-title">
      <header className={styles.header}>
        <h3 id="sketch-title">全身スケッチでポーズ作成</h3>
        <span>{capture.strokes.length} 本の線</span>
      </header>
      <SketchCanvas
        strokes={capture.strokes}
        activePoints={capture.activePoints}
        overlay={result.overlay}
        pointerHandlers={capture.pointerHandlers}
      />
      <p className={styles.sketchNotice}>
        全身をかかないとうまく認識されないので注意
      </p>
      <div className={styles.actions}>
        <button
          type="button"
          disabled={capture.strokes.length === 0}
          onClick={() => {
            capture.undo();
            resetResult();
          }}
        >
          1本戻す
        </button>
        <button
          type="button"
          disabled={capture.strokes.length === 0}
          onClick={() => {
            capture.clear();
            resetResult();
          }}
        >
          スケッチを消去
        </button>
        <button
          type="button"
          className={styles.recognizeButton}
          disabled={capture.strokes.length === 0}
          onClick={recognize}
        >
          認識する
        </button>
        <button
          type="button"
          className={styles.applyButton}
          disabled={!primaryCandidate}
          onMouseEnter={previewPrimaryCandidate}
          onMouseLeave={() => onPreviewCandidate(null)}
          onFocus={previewPrimaryCandidate}
          onBlur={() => onPreviewCandidate(null)}
          onClick={applyPrimaryCandidate}
        >
          適用する
        </button>
      </div>
      {result.warnings.length > 0 && (
        <div className={styles.resultWarnings} role="status">
          {result.warnings.map((warning) => (
            <p key={warning}>⚠ {warning}</p>
          ))}
        </div>
      )}
    </section>
  );
}
