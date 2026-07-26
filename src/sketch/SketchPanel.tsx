import { useState } from 'react';
import type {
  PoseCandidate,
  PoseState,
  SketchRecognitionResult,
  SketchRecognizer,
} from '../contracts';
import { CandidateSummary } from './CandidateSummary';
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
  showCandidateSummary = true,
  onBeforeRecognize,
  onPreviewCandidate = () => undefined,
  onApplyCandidate,
  onRecognition,
}: SketchPanelProps) {
  const capture = useStrokeCapture();
  const [result, setResult] = useState<SketchRecognitionResult>(emptyResult);

  const resetResult = () => {
    setResult(emptyResult);
    onPreviewCandidate(null);
  };

  return (
    <section className={styles.panel} aria-labelledby="sketch-title">
      <header className={styles.header}>
        <div>
          <p className={styles.eyebrow}>FULL-BODY SKETCH</p>
          <h3 id="sketch-title">全身スケッチ</h3>
        </div>
        <span>{capture.strokes.length} 本の線</span>
      </header>
      <SketchCanvas
        strokes={capture.strokes}
        activePoints={capture.activePoints}
        overlay={result.overlay}
        pointerHandlers={capture.pointerHandlers}
      />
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
          disabled={capture.strokes.length === 0}
          onClick={() => {
            if (onBeforeRecognize && !onBeforeRecognize()) return;
            const recognition = recognizer.recognize(capture.strokes, basePose);
            setResult(recognition);
            onRecognition?.(recognition);
          }}
        >
          認識する
        </button>
      </div>
      {result.warnings.length > 0 && (
        <div className={styles.resultWarnings} role="status">
          {result.warnings.map((warning) => (
            <p key={warning}>⚠ {warning}</p>
          ))}
        </div>
      )}
      {showCandidateSummary ? (
        <CandidateSummary
          candidates={result.candidates}
          onPreview={onPreviewCandidate}
          onApply={onApplyCandidate}
        />
      ) : null}
    </section>
  );
}
