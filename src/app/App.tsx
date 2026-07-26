import { useCallback, useMemo, useReducer, useRef, useState } from 'react';
import type {
  BodyPartId,
  ConstraintFeedback,
  PoseCandidate,
  PoseCommitSource,
  PoseState,
} from '../contracts';
import { computeJointPositions, createStandingPose } from '../core';
import { PoseEditor } from '../editor';
import {
  CandidateTray,
  FinishedPreview,
  ResetDialog,
  SavedPoseGallery,
  SessionSummaryDialog,
  TelemetryConsent,
  TelemetryRecorder,
  Toolbar,
  Tutorial,
  addSavedPose,
  createPoseHistory,
  hasUnsavedPose,
  loadSavedPoses,
  persistSavedPoses,
  poseHistoryReducer,
  removeSavedPose,
  svgToImageBlob,
  type SavedPose,
} from '../features';
import { createCompanionClient, LLMPanel } from '../llm';
import { SketchPanel } from '../sketch';
import '../styles/app.css';

const INITIAL_POSE = createStandingPose();
const PREVIEW_BACKGROUND = '#eef1ed';
const ARM_CAPSULE_WIDTH = 44;

function id(prefix: string) {
  return `${prefix}-${crypto.randomUUID()}`;
}

function capsulePath(
  from: { x: number; y: number },
  to: { x: number; y: number },
  width = ARM_CAPSULE_WIDTH,
): string {
  const radius = width / 2;
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy);
  if (length === 0) {
    return `M ${from.x - radius} ${from.y} A ${radius} ${radius} 0 1 0 ${from.x + radius} ${from.y} A ${radius} ${radius} 0 1 0 ${from.x - radius} ${from.y} Z`;
  }
  const nx = (-dy / length) * radius;
  const ny = (dx / length) * radius;
  return [
    `M ${from.x + nx} ${from.y + ny}`,
    `L ${to.x + nx} ${to.y + ny}`,
    `A ${radius} ${radius} 0 0 1 ${to.x - nx} ${to.y - ny}`,
    `L ${from.x - nx} ${from.y - ny}`,
    `A ${radius} ${radius} 0 0 1 ${from.x + nx} ${from.y + ny}`,
    'Z',
  ].join(' ');
}

function patternMarkup(): string {
  return '<defs><pattern id="paper-pattern" width="28" height="28" patternUnits="userSpaceOnUse"><rect width="28" height="28" fill="#fffdf7"/><path d="M0 7H28M0 21H28" stroke="#d9d2c3" stroke-width="1"/></pattern><pattern id="stripes-pattern" width="32" height="32" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><rect width="16" height="32" fill="#dcecff"/><rect x="16" width="16" height="32" fill="#fff"/></pattern><pattern id="dots-pattern" width="28" height="28" patternUnits="userSpaceOnUse"><rect width="28" height="28" fill="#fff3df"/><circle cx="7" cy="7" r="4" fill="#005fcc"/><circle cx="21" cy="21" r="4" fill="#a23b00"/></pattern></defs>';
}

function poseSvgMarkup(pose: PoseState, textureId: string): string {
  const { points: p } = computeJointPositions(pose);
  const armSegments = [
    ['leftShoulder', 'leftElbow'],
    ['leftElbow', 'leftHand'],
    ['rightShoulder', 'rightElbow'],
    ['rightElbow', 'rightHand'],
  ] as const;
  const legSegments = [
    ['leftHip', 'leftKnee'],
    ['leftKnee', 'leftFoot'],
    ['rightHip', 'rightKnee'],
    ['rightKnee', 'rightFoot'],
  ] as const;
  const torso = [
    p.torsoTopLeft,
    p.torsoTopRight,
    p.torsoBottomRight,
    p.torsoBottomLeft,
  ]
    .map((point) => `${point.x},${point.y}`)
    .join(' ');
  const textureFill = `url(#${textureId}-pattern)`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800">${patternMarkup()}<rect data-preview-background="" width="800" height="800" fill="${PREVIEW_BACKGROUND}"/><g fill="${textureFill}" stroke="#1f2937" stroke-linecap="round" stroke-linejoin="round"><polygon points="${torso}" stroke-width="8"/>${armSegments.map(([from, to]) => `<path data-preview-arm="" data-preview-arm-segment="" d="${capsulePath(p[from], p[to])}" fill="${textureFill}" stroke-width="8"/>`).join('')}${legSegments.map(([from, to]) => `<line x1="${p[from].x}" y1="${p[from].y}" x2="${p[to].x}" y2="${p[to].y}" stroke-width="18"/>`).join('')}<line x1="${p.neckBase.x}" y1="${p.neckBase.y}" x2="${p.headCenter.x}" y2="${p.headCenter.y}" stroke-width="18"/><circle cx="${p.headCenter.x}" cy="${p.headCenter.y}" r="48" stroke-width="7"/></g></svg>`;
}

function PosePreviewSvg({
  pose,
  textureId,
}: {
  pose: PoseState;
  textureId: string;
}) {
  const { points: p } = computeJointPositions(pose);
  const torso = [
    p.torsoTopLeft,
    p.torsoTopRight,
    p.torsoBottomRight,
    p.torsoBottomLeft,
  ]
    .map((point) => `${point.x},${point.y}`)
    .join(' ');
  const armSegments = [
    [p.leftShoulder, p.leftElbow],
    [p.leftElbow, p.leftHand],
    [p.rightShoulder, p.rightElbow],
    [p.rightElbow, p.rightHand],
  ];
  const legSegments = [
    [p.leftHip, p.leftKnee],
    [p.leftKnee, p.leftFoot],
    [p.rightHip, p.rightKnee],
    [p.rightKnee, p.rightFoot],
  ];

  return (
    <svg
      className="finished-pose"
      data-export-pose="primary"
      viewBox="0 0 800 800"
      role="img"
      aria-label="完成姿勢プレビュー"
    >
      <defs>
        <pattern
          id="paper-pattern"
          width="28"
          height="28"
          patternUnits="userSpaceOnUse"
        >
          <rect width="28" height="28" fill="#fffdf7" />
          <path d="M0 7H28M0 21H28" stroke="#d9d2c3" strokeWidth="1" />
        </pattern>
        <pattern
          id="stripes-pattern"
          width="32"
          height="32"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(35)"
        >
          <rect width="16" height="32" fill="#dcecff" />
          <rect x="16" width="16" height="32" fill="#fff" />
        </pattern>
        <pattern
          id="dots-pattern"
          width="28"
          height="28"
          patternUnits="userSpaceOnUse"
        >
          <rect width="28" height="28" fill="#fff3df" />
          <circle cx="7" cy="7" r="4" fill="#005fcc" />
          <circle cx="21" cy="21" r="4" fill="#a23b00" />
        </pattern>
      </defs>
      <rect
        data-preview-background=""
        width="800"
        height="800"
        fill={PREVIEW_BACKGROUND}
      />
      <g
        fill={`url(#${textureId}-pattern)`}
        stroke="#1f2937"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <polygon points={torso} strokeWidth="8" />
        {armSegments.map(([from, to], index) => (
          <path
            key={`arm-${index}`}
            data-preview-arm=""
            data-preview-arm-segment=""
            d={capsulePath(from, to)}
            fill={`url(#${textureId}-pattern)`}
            strokeWidth="8"
          />
        ))}
        {legSegments.map(([from, to], index) => (
          <line
            key={`leg-${index}`}
            x1={from.x}
            y1={from.y}
            x2={to.x}
            y2={to.y}
            strokeWidth="18"
          />
        ))}
        <line
          x1={p.neckBase.x}
          y1={p.neckBase.y}
          x2={p.headCenter.x}
          y2={p.headCenter.y}
          strokeWidth="18"
        />
        <circle
          cx={p.headCenter.x}
          cy={p.headCenter.y}
          r="48"
          strokeWidth="7"
        />
      </g>
    </svg>
  );
}

export function App() {
  const [history, dispatch] = useReducer(
    poseHistoryReducer,
    INITIAL_POSE,
    createPoseHistory,
  );
  const [previewPose, setPreviewPose] = useState<PoseState | null>(null);
  const [highlightedParts, setHighlightedParts] = useState<
    readonly BodyPartId[]
  >([]);
  const [zoom, setZoom] = useState(1);
  const [constraintsEnabled, setConstraintsEnabled] = useState(true);
  const [constraintFeedback, setConstraintFeedback] =
    useState<ConstraintFeedback>({ active: false, violations: [] });
  const [candidates, setCandidates] = useState<readonly PoseCandidate[]>([]);
  const [previousIntent, setPreviousIntent] = useState<string>();
  const [pendingIntent, setPendingIntent] = useState<string>();
  const [savedPoses, setSavedPoses] = useState<readonly SavedPose[]>(() =>
    loadSavedPoses(),
  );
  const [selectedSavedId, setSelectedSavedId] = useState<string | null>(null);
  const [textureId, setTextureId] = useState('paper');
  const [resetOpen, setResetOpen] = useState(false);
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const [editingBlocked, setEditingBlocked] = useState(false);
  const [consentPending, setConsentPending] = useState(true);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [exportMessage, setExportMessage] = useState('');
  const recorder = useMemo(
    () => new TelemetryRecorder({ storage: localStorage }),
    [],
  );
  const companionClient = useMemo(() => createCompanionClient(), []);
  const exportInProgress = useRef(false);

  const commitPose = useCallback(
    (after: PoseState, source: PoseCommitSource, label: string) => {
      dispatch({
        type: 'commit',
        transaction: {
          id: id('transaction'),
          before: history.present,
          after,
          source,
          label,
          timestamp: Date.now(),
        },
      });
      setPreviewPose(null);
      setHighlightedParts([]);
      recorder.record(
        source === 'keyboard'
          ? 'keyboardCommitted'
          : source === 'pointer'
            ? 'dragCommitted'
            : source === 'history'
              ? 'historyRestored'
              : source === 'reset'
                ? 'reset'
                : 'candidateApplied',
        { source, label },
      );
    },
    [history.present, recorder],
  );

  const previewCandidate = useCallback(
    (pose: PoseState | null, parts: readonly BodyPartId[]) => {
      setPreviewPose(pose);
      setHighlightedParts(parts);
      if (pose) recorder.record('candidatePreviewed');
    },
    [recorder],
  );

  const applyCandidate = (candidate: PoseCandidate) => {
    commitPose(candidate.pose, candidate.source, `${candidate.label}を適用`);
    if (candidate.source === 'llm' && pendingIntent) {
      setPreviousIntent(pendingIntent);
    }
    setCandidates([]);
  };

  const updateSavedPoses = (next: readonly SavedPose[]) => {
    setSavedPoses(next);
    try {
      persistSavedPoses(next);
    } catch {
      setExportMessage('ブラウザの保存領域を利用できません。');
    }
  };

  const saveCurrentPose = () => {
    const saved: SavedPose = {
      id: id('saved'),
      version: 1,
      pose: history.present,
      thumbnailSvg: poseSvgMarkup(history.present, textureId),
      textureId,
      savedAt: Date.now(),
      label: `姿勢 ${savedPoses.length + 1}`,
    };
    const next = addSavedPose(savedPoses, saved, () =>
      window.confirm('保存上限です。最も古い姿勢を置き換えますか？'),
    );
    updateSavedPoses(next);
    recorder.record('historySaved', { savedPoseId: saved.id });
  };

  const resetPose = () => {
    commitPose(INITIAL_POSE, 'reset', '初期立位へリセット');
    setResetOpen(false);
  };

  const requestReset = () => {
    if (hasUnsavedPose(history.present, INITIAL_POSE, savedPoses[0]?.pose)) {
      setResetOpen(true);
    } else if (history.present !== INITIAL_POSE) {
      resetPose();
    }
  };

  const exportImage = async (format: 'png' | 'jpeg') => {
    if (exportInProgress.current) return;
    const svg = document.querySelector<SVGSVGElement>(
      '[data-export-pose="primary"]',
    );
    if (!svg) {
      setExportMessage('完成プレビューを見つけられませんでした。');
      return;
    }
    exportInProgress.current = true;
    setExportMessage('画像を準備中…');
    try {
      await svgToImageBlob(svg, {
        format,
        background: format === 'jpeg' ? PREVIEW_BACKGROUND : null,
        filename: `pose-canvas.${format}`,
      });
      setExportMessage(`${format.toUpperCase()}を保存しました。`);
      recorder.record('imageExported', { format });
    } catch {
      setExportMessage('画像を保存できませんでした。');
    } finally {
      exportInProgress.current = false;
    }
  };

  const onEditingBlockedChange = useCallback((blocked: boolean) => {
    setEditingBlocked(blocked);
  }, []);

  return (
    <main className="app-shell">
      <header className="product-header">
        <div>
          <p className="eyebrow">HUMAN-IN-THE-LOOP POSE TOOL</p>
          <h1>Pose Canvas</h1>
          <p className="product-intro">
            大まかに描く。候補を確かめる。人形を直接動かして仕上げる。
          </p>
        </div>
        <div className="toolbar-card" data-tutorial-target="save-export">
          <Toolbar
            canUndo={history.past.length > 0}
            canRedo={history.future.length > 0}
            zoom={zoom}
            onUndo={() => {
              dispatch({ type: 'undo' });
              recorder.record('undo');
            }}
            onRedo={() => {
              dispatch({ type: 'redo' });
              recorder.record('redo');
            }}
            onReset={requestReset}
            onZoomChange={setZoom}
            onExport={(format) => void exportImage(format)}
            onTutorial={() => setTutorialOpen(true)}
            onFinish={() => setSummaryOpen(true)}
          />
          <p className="export-status" role="status">
            {exportMessage}
          </p>
        </div>
      </header>

      <div className="workspace">
        <section
          className="editor-card"
          aria-labelledby="editor-title"
          data-tutorial-target="editor"
        >
          <div className="section-heading">
            <div>
              <p className="section-number">01 / DIRECT EDIT</p>
              <h2 id="editor-title">直接つかんで微調整</h2>
            </div>
            <span className="mode-chip">
              {constraintFeedback.active ? '⚠ 制約に到達' : '編集可能'}
            </span>
          </div>
          <PoseEditor
            pose={history.present}
            previewPose={previewPose}
            highlightedParts={highlightedParts}
            zoom={zoom}
            constraintsEnabled={constraintsEnabled}
            disabled={editingBlocked || resetOpen}
            onPreviewPose={setPreviewPose}
            onCommitPose={(pose, meta) =>
              commitPose(pose, meta.source, meta.label)
            }
            onSelectionChange={(selection) =>
              recorder.record('selectionChanged', {
                selection: selection ? JSON.stringify(selection) : null,
              })
            }
            onConstraintFeedback={(feedback) => {
              setConstraintFeedback(feedback);
              if (feedback.active) recorder.record('constraintReached');
            }}
          />
          <label className="constraint-toggle">
            <input
              type="checkbox"
              checked={!constraintsEnabled}
              onChange={(event) =>
                setConstraintsEnabled(!event.currentTarget.checked)
              }
            />
            制約を一時解除（安全上限は維持）
          </label>
        </section>

        <aside className="side-column">
          <section className="preview-card">
            <div className="section-heading compact">
              <div>
                <p className="section-number">LIVE OUTPUT</p>
                <h2>完成プレビュー</h2>
              </div>
              <button
                type="button"
                className="save-pose"
                onClick={saveCurrentPose}
              >
                履歴に保存
              </button>
            </div>
            <FinishedPreview
              pose={previewPose ?? history.present}
              textureId={textureId}
              onTextureChange={setTextureId}
              renderPose={(pose) => (
                <PosePreviewSvg pose={pose} textureId={textureId} />
              )}
            />
            <SavedPoseGallery
              poses={savedPoses}
              selectedId={selectedSavedId}
              onPreview={(pose, savedId) => {
                setPreviewPose(pose);
                setSelectedSavedId(savedId);
              }}
              onRestore={(saved) => {
                commitPose(saved.pose, 'history', `${saved.label}を復元`);
                setSelectedSavedId(null);
              }}
              onDelete={(saved) =>
                updateSavedPoses(
                  removeSavedPose(savedPoses, saved.id, () =>
                    window.confirm(`${saved.label}を削除しますか？`),
                  ),
                )
              }
            />
          </section>
        </aside>

        <section
          className="input-card sketch-card"
          data-tutorial-target="sketch"
        >
          <div className="section-heading">
            <div>
              <p className="section-number">02 / ROUGH INPUT</p>
              <h2>全身を描いて候補化</h2>
            </div>
            <span className="mode-chip">順序は自由</span>
          </div>
          <SketchPanel
            basePose={history.present}
            showCandidateSummary={false}
            onPreviewCandidate={(candidate) =>
              previewCandidate(
                candidate?.pose ?? null,
                candidate?.changedParts ?? [],
              )
            }
            onApplyCandidate={applyCandidate}
            onRecognition={(result) => {
              setCandidates(result.candidates);
              recorder.record('sketchRecognized', {
                candidateCount: result.candidates.length,
              });
            }}
          />
        </section>

        <section className="input-card llm-card" data-tutorial-target="llm">
          <div className="section-heading">
            <div>
              <p className="section-number">03 / LANGUAGE INPUT</p>
              <h2>言葉から3案をつくる</h2>
            </div>
            <span className="mode-chip">任意のローカル接続</span>
          </div>
          <LLMPanel
            currentPose={history.present}
            client={companionClient}
            previousAcceptedIntent={previousIntent}
            onCandidates={(next, intent) => {
              setCandidates(next);
              setPendingIntent(intent);
              recorder.record('llmSucceeded', {
                candidateCount: next.length,
                prompt: intent,
              });
            }}
          />
        </section>
      </div>

      {candidates.length > 0 ? (
        <div className="candidate-dock">
          <CandidateTray
            candidates={candidates}
            onPreview={previewCandidate}
            onApply={applyCandidate}
            onDismiss={() => {
              setCandidates([]);
              recorder.record('candidateDismissed');
            }}
          />
        </div>
      ) : null}

      {consentPending ? (
        <div className="consent-card">
          <TelemetryConsent
            onDecision={(consented, includePrompt) => {
              recorder.setConsent(consented, includePrompt);
              if (consented) recorder.record('sessionStarted');
              setConsentPending(false);
            }}
          />
        </div>
      ) : null}

      <ResetDialog
        open={resetOpen}
        onSaveAndReset={() => {
          saveCurrentPose();
          resetPose();
        }}
        onReset={resetPose}
        onCancel={() => setResetOpen(false)}
      />
      <Tutorial
        open={tutorialOpen}
        reducedMotion={
          window.matchMedia('(prefers-reduced-motion: reduce)').matches
        }
        onClose={() => setTutorialOpen(false)}
        onEditingBlockedChange={onEditingBlockedChange}
      />
      <SessionSummaryDialog
        open={summaryOpen}
        recorder={recorder}
        onClose={() => setSummaryOpen(false)}
      />
    </main>
  );
}
