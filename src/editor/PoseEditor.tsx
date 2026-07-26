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
      <svg
        viewBox={`${origin} ${origin} ${size} ${size}`}
        role="application"
        aria-label="キャラクターのポーズ編集"
        aria-disabled={disabled}
        className="poseCanvas"
        data-testid="pose-editor"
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
          renderOrder={props.renderOrder}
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
          />
          <ConstraintFeedback
            feedback={feedback}
            x={origin + 30}
            y={origin + 78}
          />
        </g>
      </svg>
      <div className="editorStatusFixed" role="status" aria-live="polite">
        {pointer.status ?? '体の部位を選択してポーズを編集'}
      </div>
      <p className="editorHelp">最後に選択した部位が最前面に表示されます</p>
    </div>
  );
}
