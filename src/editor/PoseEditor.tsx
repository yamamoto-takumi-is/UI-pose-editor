import { useMemo, useState } from 'react';
import type {
  BodyPartId,
  ConstraintFeedback as Feedback,
  EditorSelection,
  PoseEditorProps,
} from '../contracts';
import { computeJointPositions } from '../core';
import { CharacterSvg } from './CharacterSvg';
import { ConstraintFeedback } from './ConstraintFeedback';
import { GhostPose } from './GhostPose';
import { Handles } from './Handles';
import { InteractionLayer } from './InteractionLayer';
import { selectionPart } from './hitTargets';
import { useKeyboardInteraction } from './useKeyboardInteraction';
import { usePointerInteraction } from './usePointerInteraction';
import './editor.css';

const VIEWBOX_SIZE = 800;

export function PoseEditor(props: PoseEditorProps) {
  const [selection, setSelection] = useState<EditorSelection | null>(null);
  const disabled = props.disabled ?? false;
  const constraintsEnabled = props.constraintsEnabled !== false;
  const zoom = Math.min(2, Math.max(0.5, props.zoom));
  const size = VIEWBOX_SIZE / zoom;
  const origin = (VIEWBOX_SIZE - size) / 2;
  const viewBox = useMemo(
    () => ({ x: origin, y: origin, size }),
    [origin, size],
  );
  const displayedPose = props.previewPose ?? props.pose;
  const positions = computeJointPositions(displayedPose);

  const notifySelection = (next: EditorSelection | null) => {
    setSelection(next);
    props.onSelectionChange(next);
  };

  const pointer = usePointerInteraction({
    pose: props.pose,
    viewBox,
    disabled,
    constraintsEnabled,
    onPreviewPose: props.onPreviewPose,
    onCommitPose: props.onCommitPose,
    onSelectionChange: notifySelection,
    onConstraintFeedback: props.onConstraintFeedback,
  });

  const onKeyDown = useKeyboardInteraction({
    pose: displayedPose,
    selection,
    disabled,
    constraintsEnabled,
    onPreviewPose: props.onPreviewPose,
    onCommitPose: props.onCommitPose,
    onSelectionChange: notifySelection,
    onConstraintFeedback: props.onConstraintFeedback,
    cancelDrag: pointer.cancel,
  });

  const ghostPositions = pointer.dragStartPose
    ? computeJointPositions(pointer.dragStartPose)
    : null;
  const selectedHighlight: BodyPartId[] = selection
    ? [selectionPart(selection)]
    : [];
  const highlightedParts = [
    ...new Set([...props.highlightedParts, ...selectedHighlight]),
  ];
  const feedback: Feedback = pointer.feedback;

  return (
    <div className="poseEditor" data-disabled={disabled || undefined}>
      <div className="editorStatusFixed" role="status" aria-live="polite">
        {pointer.status ?? 'ハンドルを選択してポーズを編集'}
      </div>
      <svg
        viewBox={`${origin} ${origin} ${size} ${size}`}
        role="application"
        aria-label="キャラクターのポーズ編集"
        aria-describedby="pose-editor-help"
        aria-disabled={disabled}
        tabIndex={disabled ? -1 : 0}
        className="poseCanvas"
        data-testid="pose-editor"
        onKeyDown={onKeyDown}
        {...pointer.eventHandlers}
      >
        <rect
          className="canvasBackground"
          x="0"
          y="0"
          width="800"
          height="800"
          aria-hidden="true"
          onPointerDown={(event) => {
            event.stopPropagation();
            notifySelection(null);
            props.onPreviewPose(null);
          }}
        />
        <g data-editor-layer>
          <GhostPose positions={ghostPositions} />
        </g>
        <CharacterSvg
          positions={positions}
          highlightedParts={highlightedParts}
        />
        <g data-editor-layer>
          <InteractionLayer
            selection={selection}
            positions={positions}
            ikTarget={pointer.ikTarget}
          />
          <Handles
            positions={positions}
            selection={selection}
            disabled={disabled}
            onSelectionChange={notifySelection}
          />
          <ConstraintFeedback
            feedback={feedback}
            x={origin + 30}
            y={origin + 78}
          />
        </g>
      </svg>
      <p className="keyboardHelp" id="pose-editor-help">
        Tabで部位を選択、矢印キーで調整、Shift併用で大きく調整、 Escapeで解除
      </p>
    </div>
  );
}
