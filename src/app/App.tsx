import { useCallback, useMemo, useReducer, useRef, useState } from 'react';
import type {
  BodyPartId,
  ConstraintFeedback,
  EditorSelection,
  PoseCandidate,
  PoseCommitSource,
  PoseState,
} from '../contracts';
import { computeJointPositions, createStandingPose } from '../core';
import { PoseEditor } from '../editor';
import {
  CandidateTray,
  EditorToolbar,
  FinishFlow,
  FinishedPreview,
  GlobalToolbar,
  PendingCandidateDialog,
  ResetDialog,
  SavedPoseGallery,
  SessionSummaryDialog,
  TelemetryConsent,
  TelemetryRecorder,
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
const LEG_CAPSULE_WIDTH = 40;
const NECK_CAPSULE_WIDTH = 34;
const PREVIEW_EDGE: Record<string, string> = {
  paper: '#a89b83',
  stripes: '#557fa8',
  dots: '#9c5b2d',
};

const DEFAULT_RENDER_ORDER: readonly BodyPartId[] = [
  'leftArm',
  'rightArm',
  'leftLeg',
  'rightLeg',
  'neck',
  'torso',
  'head',
];

function renderGroupForSelection(
  selection: EditorSelection | null,
): BodyPartId | null {
  if (!selection) return null;
  if (selection.kind === 'torso') return 'torso';
  const part =
    selection.kind === 'joint'
      ? selection.joint
      : selection.kind === 'segment'
        ? selection.segment
        : selection.effector;
  if (
    part.startsWith('left') &&
    /(Shoulder|Elbow|UpperArm|Forearm|Hand)/.test(part)
  )
    return 'leftArm';
  if (
    part.startsWith('right') &&
    /(Shoulder|Elbow|UpperArm|Forearm|Hand)/.test(part)
  )
    return 'rightArm';
  if (part.startsWith('left') && /(Hip|Knee|Thigh|Shin|Foot)/.test(part))
    return 'leftLeg';
  if (part.startsWith('right') && /(Hip|Knee|Thigh|Shin|Foot)/.test(part))
    return 'rightLeg';
  return part === 'waist' ? 'torso' : part;
}

function id(prefix: string) {
  return `${prefix}-${crypto.randomUUID()}`;
}

function patternMarkup(): string {
  return '<defs><filter id="preview-shadow" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="7" dy="10" stdDeviation="9" flood-color="#253447" flood-opacity=".22"/></filter><linearGradient id="preview-shade" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".48" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#26384d" stop-opacity=".3"/></linearGradient><pattern id="paper-pattern" width="28" height="28" patternUnits="userSpaceOnUse"><rect width="28" height="28" fill="#f4e7c7"/><path d="M0 7H28M0 21H28" stroke="#c8b58e" stroke-width="1.5"/></pattern><pattern id="stripes-pattern" width="32" height="32" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><rect width="16" height="32" fill="#8fc2ec"/><rect x="16" width="16" height="32" fill="#dcecff"/></pattern><pattern id="dots-pattern" width="28" height="28" patternUnits="userSpaceOnUse"><rect width="28" height="28" fill="#f6cf98"/><circle cx="7" cy="7" r="4" fill="#236ebd"/><circle cx="21" cy="21" r="4" fill="#b65522"/></pattern></defs>';
}

function poseSvgMarkup(
  pose: PoseState,
  textureId: string,
  renderOrder: readonly BodyPartId[] = DEFAULT_RENDER_ORDER,
): string {
  const { points: p } = computeJointPositions(pose);
  const armLimbs = [
    ['leftShoulder', 'leftElbow', 'leftHand'],
    ['rightShoulder', 'rightElbow', 'rightHand'],
  ] as const;
  const legLimbs = [
    ['leftHip', 'leftKnee', 'leftFoot'],
    ['rightHip', 'rightKnee', 'rightFoot'],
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
  const edge = PREVIEW_EDGE[textureId] ?? PREVIEW_EDGE.paper;
  const points = (ids: readonly (keyof typeof p)[]) =>
    ids.map((point) => `${p[point].x},${p[point].y}`).join(' ');
  const limb = (
    ids: readonly (keyof typeof p)[],
    width: number,
    attribute: string,
  ) =>
    `<polyline points="${points(ids)}" fill="none" stroke="${edge}" stroke-width="${width + 10}" stroke-linecap="round" stroke-linejoin="round"/><polyline ${attribute} points="${points(ids)}" fill="none" stroke="${textureFill}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/><polyline points="${points(ids)}" fill="none" stroke="url(#preview-shade)" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" opacity=".45"/>`;
  const layers: Record<string, string> = {
    leftArm: limb(
      armLimbs[0],
      ARM_CAPSULE_WIDTH,
      'data-preview-arm="" data-preview-layer="leftArm"',
    ),
    rightArm: limb(
      armLimbs[1],
      ARM_CAPSULE_WIDTH,
      'data-preview-arm="" data-preview-layer="rightArm"',
    ),
    leftLeg: limb(
      legLimbs[0],
      LEG_CAPSULE_WIDTH,
      'data-preview-leg="" data-preview-layer="leftLeg"',
    ),
    rightLeg: limb(
      legLimbs[1],
      LEG_CAPSULE_WIDTH,
      'data-preview-leg="" data-preview-layer="rightLeg"',
    ),
    neck: limb(
      ['neckBase', 'headCenter'],
      NECK_CAPSULE_WIDTH,
      'data-preview-neck="" data-preview-layer="neck"',
    ),
    torso: `<g data-preview-layer="torso"><polygon data-preview-torso="" points="${torso}" fill="${textureFill}" stroke="${edge}" stroke-width="10"/><polygon points="${torso}" fill="url(#preview-shade)" opacity=".42"/></g>`,
    head: `<g data-preview-layer="head"><circle cx="${p.headCenter.x}" cy="${p.headCenter.y}" r="48" fill="${textureFill}" stroke="${edge}" stroke-width="8"/><circle cx="${p.headCenter.x}" cy="${p.headCenter.y}" r="48" fill="url(#preview-shade)" opacity=".42"/></g>`,
  };
  const ordered = [
    ...DEFAULT_RENDER_ORDER.filter((part) => !renderOrder.includes(part)),
    ...renderOrder,
  ]
    .map((part) => layers[part] ?? '')
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800">${patternMarkup()}<rect data-preview-background="" width="800" height="800" fill="${PREVIEW_BACKGROUND}"/><g filter="url(#preview-shadow)">${ordered}</g></svg>`;
}

function PosePreviewSvg({
  pose,
  textureId,
  renderOrder,
}: {
  pose: PoseState;
  textureId: string;
  renderOrder: readonly BodyPartId[];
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
  const armLimbs = [
    [p.leftShoulder, p.leftElbow, p.leftHand],
    [p.rightShoulder, p.rightElbow, p.rightHand],
  ];
  const legLimbs = [
    [p.leftHip, p.leftKnee, p.leftFoot],
    [p.rightHip, p.rightKnee, p.rightFoot],
  ];
  const edge = PREVIEW_EDGE[textureId] ?? PREVIEW_EDGE.paper;
  const points = (limb: readonly { x: number; y: number }[]) =>
    limb.map((point) => `${point.x},${point.y}`).join(' ');
  const limbLayers: Record<
    string,
    { points: readonly { x: number; y: number }[]; width: number; kind: string }
  > = {
    leftArm: { points: armLimbs[0], width: ARM_CAPSULE_WIDTH, kind: 'arm' },
    rightArm: { points: armLimbs[1], width: ARM_CAPSULE_WIDTH, kind: 'arm' },
    leftLeg: { points: legLimbs[0], width: LEG_CAPSULE_WIDTH, kind: 'leg' },
    rightLeg: { points: legLimbs[1], width: LEG_CAPSULE_WIDTH, kind: 'leg' },
  };
  const orderedLayers = [
    ...DEFAULT_RENDER_ORDER.filter((part) => !renderOrder.includes(part)),
    ...renderOrder,
  ];
  const renderLayer = (part: BodyPartId) => {
    const layer = limbLayers[part];
    if (layer) {
      return (
        <g key={part} data-preview-layer={part}>
          <polyline
            points={points(layer.points)}
            fill="none"
            stroke={edge}
            strokeWidth={layer.width + 10}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <polyline
            {...(layer.kind === 'arm'
              ? { 'data-preview-arm': '' }
              : { 'data-preview-leg': '' })}
            points={points(layer.points)}
            fill="none"
            stroke={`url(#${textureId}-pattern)`}
            strokeWidth={layer.width}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <polyline
            points={points(layer.points)}
            fill="none"
            stroke="url(#preview-shade)"
            strokeWidth={layer.width}
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity=".45"
          />
        </g>
      );
    }
    if (part === 'neck') {
      return (
        <g key={part} data-preview-layer={part}>
          <line
            data-preview-neck=""
            x1={p.neckBase.x}
            y1={p.neckBase.y}
            x2={p.headCenter.x}
            y2={p.headCenter.y}
            stroke={edge}
            strokeWidth={NECK_CAPSULE_WIDTH + 10}
            strokeLinecap="round"
          />
          <line
            x1={p.neckBase.x}
            y1={p.neckBase.y}
            x2={p.headCenter.x}
            y2={p.headCenter.y}
            stroke={`url(#${textureId}-pattern)`}
            strokeWidth={NECK_CAPSULE_WIDTH}
            strokeLinecap="round"
          />
        </g>
      );
    }
    if (part === 'torso') {
      return (
        <g key={part} data-preview-layer={part}>
          <polygon
            data-preview-torso=""
            points={torso}
            fill={`url(#${textureId}-pattern)`}
            stroke={edge}
            strokeWidth="10"
          />
          <polygon points={torso} fill="url(#preview-shade)" opacity=".42" />
        </g>
      );
    }
    if (part === 'head') {
      return (
        <g key={part} data-preview-layer={part}>
          <circle
            cx={p.headCenter.x}
            cy={p.headCenter.y}
            r="48"
            fill={`url(#${textureId}-pattern)`}
            stroke={edge}
            strokeWidth="8"
          />
          <circle
            cx={p.headCenter.x}
            cy={p.headCenter.y}
            r="48"
            fill="url(#preview-shade)"
            opacity=".42"
          />
        </g>
      );
    }
    return null;
  };

  return (
    <svg
      className="finished-pose"
      data-export-pose="primary"
      viewBox="0 0 800 800"
      role="img"
      aria-label="完成姿勢プレビュー"
    >
      <defs>
        <filter
          id="preview-shadow"
          x="-20%"
          y="-20%"
          width="140%"
          height="150%"
        >
          <feDropShadow
            dx="7"
            dy="10"
            stdDeviation="9"
            floodColor="#253447"
            floodOpacity=".22"
          />
        </filter>
        <linearGradient id="preview-shade" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".55" />
          <stop offset=".48" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#26384d" stopOpacity=".3" />
        </linearGradient>
        <pattern
          id="paper-pattern"
          width="28"
          height="28"
          patternUnits="userSpaceOnUse"
        >
          <rect width="28" height="28" fill="#f4e7c7" />
          <path d="M0 7H28M0 21H28" stroke="#c8b58e" strokeWidth="1.5" />
        </pattern>
        <pattern
          id="stripes-pattern"
          width="32"
          height="32"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(35)"
        >
          <rect width="16" height="32" fill="#8fc2ec" />
          <rect x="16" width="16" height="32" fill="#dcecff" />
        </pattern>
        <pattern
          id="dots-pattern"
          width="28"
          height="28"
          patternUnits="userSpaceOnUse"
        >
          <rect width="28" height="28" fill="#f6cf98" />
          <circle cx="7" cy="7" r="4" fill="#236ebd" />
          <circle cx="21" cy="21" r="4" fill="#b65522" />
        </pattern>
      </defs>
      <rect
        data-preview-background=""
        width="800"
        height="800"
        fill={PREVIEW_BACKGROUND}
      />
      <g filter="url(#preview-shadow)">{orderedLayers.map(renderLayer)}</g>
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
  const [renderOrder, setRenderOrder] =
    useState<readonly BodyPartId[]>(DEFAULT_RENDER_ORDER);
  const [zoom, setZoom] = useState(1);
  const [constraintFeedback, setConstraintFeedback] =
    useState<ConstraintFeedback>({ active: false, violations: [] });
  const [candidates, setCandidates] = useState<readonly PoseCandidate[]>([]);
  const [candidateConflictMessage, setCandidateConflictMessage] = useState<
    string | null
  >(null);
  const [previousIntent, setPreviousIntent] = useState<string>();
  const [pendingIntent, setPendingIntent] = useState<string>();
  const [sketchCandidatePending, setSketchCandidatePending] = useState(false);
  const [savedPoses, setSavedPoses] = useState<readonly SavedPose[]>(() =>
    loadSavedPoses(),
  );
  const [selectedSavedId, setSelectedSavedId] = useState<string | null>(null);
  const [textureId, setTextureId] = useState('paper');
  const [resetOpen, setResetOpen] = useState(false);
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const [editingBlocked, setEditingBlocked] = useState(false);
  const [consentStatus, setConsentStatus] = useState<
    'pending' | 'consented' | 'declined'
  >('pending');
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [finishOpen, setFinishOpen] = useState(false);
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
    if (candidate.source === 'sketch') setSketchCandidatePending(false);
    setCandidates([]);
  };

  const allowLLMGeneration = () => {
    if (!sketchCandidatePending) return true;
    setCandidateConflictMessage(
      'スケッチを適用するか否かが未選択です。先に「適用する」で確定するか、スケッチを消去してください。',
    );
    return false;
  };

  const allowSketchRecognition = () => {
    if (candidates[0]?.source !== 'llm') return true;
    setCandidateConflictMessage(
      'LLMの自然言語候補を適用するか否かが未選択です。先に候補を適用するか、閉じてください。',
    );
    return false;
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
      thumbnailSvg: poseSvgMarkup(history.present, textureId, renderOrder),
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
        <div className="product-brand">
          <h1>Pose Canvas</h1>
        </div>
        <div className="toolbar-card global-toolbar-card">
          <GlobalToolbar
            onTutorial={() => setTutorialOpen(true)}
            onViewRecords={() => setSummaryOpen(true)}
            onFinish={() => setFinishOpen(true)}
          />
          {exportMessage ? (
            <p className="export-status" role="status">
              {exportMessage}
            </p>
          ) : null}
        </div>
      </header>

      <div
        className={`workspace${candidates.length > 0 ? ' has-llm-candidates' : ''}`}
      >
        <section
          className="editor-card"
          aria-labelledby="editor-title"
          data-tutorial-target="editor"
        >
          <div className="section-heading">
            <h2 className="panel-title" id="editor-title">
              マウスで微調整
            </h2>
            {constraintFeedback.active ? (
              <span className="safety-warning">⚠ 安全上限に到達</span>
            ) : null}
          </div>
          <EditorToolbar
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
          />
          <PoseEditor
            pose={history.present}
            previewPose={previewPose}
            highlightedParts={highlightedParts}
            renderOrder={renderOrder}
            zoom={zoom}
            constraintsEnabled={false}
            disabled={
              editingBlocked || resetOpen || consentStatus === 'pending'
            }
            onPreviewPose={setPreviewPose}
            onCommitPose={(pose, meta) =>
              commitPose(pose, meta.source, meta.label)
            }
            onSelectionChange={(selection) => {
              if (!selection) {
                setHighlightedParts([]);
                setPreviewPose(null);
              } else {
                const front = renderGroupForSelection(selection);
                if (front) {
                  setRenderOrder((current) => [
                    ...current.filter((part) => part !== front),
                    front,
                  ]);
                }
              }
              recorder.record('selectionChanged', {
                selection: selection ? JSON.stringify(selection) : null,
              });
            }}
            onConstraintFeedback={(feedback) => {
              setConstraintFeedback(feedback);
              if (feedback.active) recorder.record('constraintReached');
            }}
          />
        </section>

        <aside className="side-column">
          <section className="preview-card" data-tutorial-target="save-export">
            <div className="section-heading compact">
              <h2 className="panel-title">完成プレビュー</h2>
              <div className="preview-actions">
                <button type="button" onClick={() => void exportImage('png')}>
                  PNG保存
                </button>
                <button
                  type="button"
                  className="save-pose"
                  onClick={saveCurrentPose}
                >
                  履歴に保存
                </button>
              </div>
            </div>
            <FinishedPreview
              pose={previewPose ?? history.present}
              textureId={textureId}
              onTextureChange={setTextureId}
              renderPose={(pose) => (
                <PosePreviewSvg
                  pose={pose}
                  textureId={textureId}
                  renderOrder={renderOrder}
                />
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
          <section className="input-card llm-card" data-tutorial-target="llm">
            <div className="section-heading">
              <h2 className="panel-title">自然言語でポーズ作成</h2>
            </div>
            <LLMPanel
              currentPose={history.present}
              client={companionClient}
              previousAcceptedIntent={previousIntent}
              onBeforeGenerate={allowLLMGeneration}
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
        </aside>

        <section
          className="input-card sketch-card"
          data-tutorial-target="sketch"
        >
          <SketchPanel
            basePose={history.present}
            showCandidateSummary={false}
            onBeforeRecognize={allowSketchRecognition}
            onPreviewCandidate={(candidate) =>
              previewCandidate(
                candidate?.pose ?? null,
                candidate?.changedParts ?? [],
              )
            }
            onApplyCandidate={applyCandidate}
            onRecognition={(result) => {
              setSketchCandidatePending(result.candidates.length > 0);
              recorder.record('sketchRecognized', {
                candidateCount: result.candidates.length,
              });
            }}
          />
        </section>

        {candidates.length > 0 ? (
          <div className="candidate-dock llm-candidate-dock">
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
      </div>

      {consentStatus === 'pending' ? (
        <div className="consent-gate">
          <div
            className="consent-card"
            role="dialog"
            aria-modal="true"
            aria-label="操作ログの同意"
          >
            <TelemetryConsent
              onDecision={(consented, includePrompt) => {
                recorder.setConsent(consented, includePrompt);
                if (consented) recorder.record('sessionStarted');
                setConsentStatus(consented ? 'consented' : 'declined');
              }}
            />
          </div>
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
        consentStatus={consentStatus}
        onClose={() => setSummaryOpen(false)}
      />
      <PendingCandidateDialog
        open={candidateConflictMessage !== null}
        message={candidateConflictMessage ?? ''}
        onClose={() => setCandidateConflictMessage(null)}
      />
      <FinishFlow
        open={finishOpen}
        onCancel={() => setFinishOpen(false)}
        onConfirm={() => recorder.record('sessionEnded')}
      />
    </main>
  );
}
