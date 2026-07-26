export type JointId =
  | 'neck'
  | 'waist'
  | 'leftShoulder'
  | 'leftElbow'
  | 'rightShoulder'
  | 'rightElbow'
  | 'leftHip'
  | 'leftKnee'
  | 'rightHip'
  | 'rightKnee';

export type LimbId = 'leftArm' | 'rightArm' | 'leftLeg' | 'rightLeg';
export type EndEffectorId = 'leftHand' | 'rightHand' | 'leftFoot' | 'rightFoot';

export type BodyPointId =
  | 'torsoCenter'
  | 'torsoTopLeft'
  | 'torsoTopRight'
  | 'torsoBottomLeft'
  | 'torsoBottomRight'
  | 'neckBase'
  | 'headCenter'
  | 'leftShoulder'
  | 'leftElbow'
  | 'leftHand'
  | 'rightShoulder'
  | 'rightElbow'
  | 'rightHand'
  | 'waistCenter'
  | 'leftHip'
  | 'leftKnee'
  | 'leftFoot'
  | 'rightHip'
  | 'rightKnee'
  | 'rightFoot';

export type BodySegmentId =
  | 'head'
  | 'torso'
  | 'leftUpperArm'
  | 'leftForearm'
  | 'rightUpperArm'
  | 'rightForearm'
  | 'leftThigh'
  | 'leftShin'
  | 'rightThigh'
  | 'rightShin';

export type BodyPartId =
  BodySegmentId | LimbId | JointId | EndEffectorId | 'wholeBody';

export type PoseTemplateId = 'standing' | 'clark' | 'running' | 'shiko';
export type CandidateSource = 'sketch' | 'llm';

export interface Point {
  x: number;
  y: number;
}

export interface TorsoPose {
  x: number;
  y: number;
  rotation: number;
}

export interface PoseState {
  version: 1;
  torso: TorsoPose;
  joints: Record<JointId, number>;
  bendHints: Record<LimbId, -1 | 1>;
}

export interface CharacterDimensions {
  torsoWidth: number;
  torsoHeight: number;
  headRadius: number;
  neckLength: number;
  pelvisWidth: number;
  upperArm: number;
  forearm: number;
  thigh: number;
  shin: number;
}

export interface JointPositions {
  points: Record<BodyPointId, Point>;
  segmentAngles: Record<BodySegmentId, number>;
}

export type PoseCommand =
  | { type: 'translateTorso'; dx: number; dy: number }
  | { type: 'rotateTorso'; deltaRadians: number }
  | { type: 'rotateJoint'; joint: JointId; deltaRadians: number }
  | { type: 'setJoint'; joint: JointId; radians: number }
  | { type: 'moveEffector'; effector: EndEffectorId; target: Point }
  | { type: 'applyTemplate'; templateId: PoseTemplateId };

export interface IKOptions {
  constraintsEnabled?: boolean;
  preserveBend?: boolean;
}

export interface IKResult {
  pose: PoseState;
  reachedTarget: boolean;
  clamped: boolean;
  reason?: 'tooFar' | 'tooNear' | 'jointLimit' | 'invalidTarget';
}

export interface ConstraintViolation {
  joint?: JointId;
  part: BodyPartId;
  kind: 'jointLimit' | 'coordinateLimit' | 'nonFinite';
  message: string;
}

export interface ConstraintResult {
  pose: PoseState;
  clamped: boolean;
  violations: readonly ConstraintViolation[];
}

export type PoseValidationResult =
  { ok: true; pose: PoseState } | { ok: false; errors: readonly string[] };

export type CommandResult =
  | { ok: true; pose: PoseState; violations: readonly ConstraintViolation[] }
  | { ok: false; errors: readonly string[] };

export interface PoseCandidate {
  id: string;
  source: CandidateSource;
  label: string;
  description: string;
  pose: PoseState;
  changedParts: readonly BodyPartId[];
  confidence?: number;
  warnings: readonly string[];
}

export type EditorSelection =
  | { kind: 'torso' }
  | { kind: 'joint'; joint: JointId }
  | { kind: 'segment'; segment: BodySegmentId }
  | { kind: 'effector'; effector: EndEffectorId };

export interface PoseCommitMeta {
  source: 'pointer' | 'keyboard';
  label: string;
  selectedPart: BodyPartId;
}

export interface ConstraintFeedback {
  active: boolean;
  violations: readonly ConstraintViolation[];
}

export interface PoseEditorProps {
  pose: PoseState;
  previewPose: PoseState | null;
  highlightedParts: readonly BodyPartId[];
  renderOrder?: readonly BodyPartId[];
  zoom: number;
  constraintsEnabled?: boolean;
  disabled?: boolean;
  onPreviewPose(pose: PoseState | null): void;
  onCommitPose(pose: PoseState, meta: PoseCommitMeta): void;
  onSelectionChange(selection: EditorSelection | null): void;
  onConstraintFeedback(feedback: ConstraintFeedback): void;
}

export interface Stroke {
  id: string;
  points: readonly Point[];
  startedAt: number;
  endedAt: number;
}

export type SketchOverlayItem =
  | { kind: 'path'; id: string; label: string; points: readonly Point[] }
  | { kind: 'point'; id: string; label: string; point: Point }
  | { kind: 'target'; id: string; label: string; point: Point };

export interface SketchRecognitionResult {
  candidates: readonly PoseCandidate[];
  overlay: readonly SketchOverlayItem[];
  warnings: readonly string[];
}

export interface SketchRecognizer {
  recognize(
    strokes: readonly Stroke[],
    basePose: PoseState,
  ): SketchRecognitionResult;
}

export interface PoseGenerationRequest {
  requestId: string;
  prompt: string;
  currentPose: PoseState;
  previousAcceptedIntent?: string;
}

export interface PoseGenerationResponse {
  requestId: string;
  candidates: readonly PoseCandidate[];
  generatedAt: string;
}

export interface CompanionHealth {
  connected: boolean;
  codexAvailable: boolean;
  version?: string;
  message: string;
}

export interface CompanionClient {
  health(signal?: AbortSignal): Promise<CompanionHealth>;
  generateCandidates(
    request: PoseGenerationRequest,
    signal?: AbortSignal,
  ): Promise<PoseGenerationResponse>;
}

export type PoseCommitSource =
  'pointer' | 'keyboard' | 'sketch' | 'llm' | 'history' | 'reset';

export interface PoseTransaction {
  id: string;
  before: PoseState;
  after: PoseState;
  source: PoseCommitSource;
  label: string;
  timestamp: number;
}

export type TelemetryEventType =
  | 'sessionStarted'
  | 'sessionEnded'
  | 'taskStarted'
  | 'taskCompleted'
  | 'selectionChanged'
  | 'dragStarted'
  | 'dragCommitted'
  | 'dragCancelled'
  | 'keyboardCommitted'
  | 'sketchStrokeAdded'
  | 'sketchStrokeUndone'
  | 'sketchCleared'
  | 'sketchRecognized'
  | 'candidatePreviewed'
  | 'candidateApplied'
  | 'candidateDismissed'
  | 'undo'
  | 'redo'
  | 'reset'
  | 'historySaved'
  | 'historyRestored'
  | 'constraintReached'
  | 'idleStarted'
  | 'idleEnded'
  | 'imageExported'
  | 'llmRequested'
  | 'llmSucceeded'
  | 'llmFailed';

export interface TelemetryEvent {
  sessionId: string;
  sequence: number;
  at: number;
  type: TelemetryEventType;
  payload: Record<string, boolean | number | string | null>;
}
