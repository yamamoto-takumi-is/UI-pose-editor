import { useCallback } from 'react';
import type {
  ConstraintFeedback,
  EditorSelection,
  PoseCommitMeta,
  PoseState,
} from '../contracts';
import { computeJointPositions, solveTwoBoneIK } from '../core';
import { applyEditorCommand } from './applyEditorCommand';
import { segmentJoint, selectionPart } from './hitTargets';

interface KeyboardInteractionOptions {
  pose: PoseState;
  selection: EditorSelection | null;
  disabled: boolean;
  constraintsEnabled: boolean;
  onPreviewPose(pose: PoseState | null): void;
  onCommitPose(pose: PoseState, meta: PoseCommitMeta): void;
  onSelectionChange(selection: EditorSelection | null): void;
  onConstraintFeedback(feedback: ConstraintFeedback): void;
  cancelDrag(): void;
}

function isTextInput(target: EventTarget | null) {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      target.tagName === 'INPUT' ||
      target.tagName === 'TEXTAREA' ||
      target.tagName === 'SELECT')
  );
}

function selectionLabel(selection: EditorSelection) {
  switch (selection.kind) {
    case 'torso':
      return '胴体をキーボードで移動';
    case 'joint':
      return `${selection.joint}をキーボードで回転`;
    case 'segment':
      return `${selection.segment}をキーボードで回転`;
    case 'effector':
      return `${selection.effector}をキーボードIKで移動`;
  }
}

export function useKeyboardInteraction(options: KeyboardInteractionOptions) {
  return useCallback(
    (event: React.KeyboardEvent<SVGSVGElement>) => {
      if (options.disabled || isTextInput(event.target)) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        options.cancelDrag();
        options.onPreviewPose(null);
        options.onSelectionChange(null);
        options.onConstraintFeedback({ active: false, violations: [] });
        return;
      }
      if (!options.selection) return;
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        options.onSelectionChange(options.selection);
        return;
      }
      if (
        event.key !== 'ArrowLeft' &&
        event.key !== 'ArrowRight' &&
        event.key !== 'ArrowUp' &&
        event.key !== 'ArrowDown'
      ) {
        return;
      }

      const movement = event.shiftKey ? 10 : 2;
      const rotation = ((event.shiftKey ? 5 : 1) * Math.PI) / 180;
      const dx =
        event.key === 'ArrowLeft'
          ? -movement
          : event.key === 'ArrowRight'
            ? movement
            : 0;
      const dy =
        event.key === 'ArrowUp'
          ? -movement
          : event.key === 'ArrowDown'
            ? movement
            : 0;
      const selection = options.selection;
      let command: Parameters<typeof applyEditorCommand>[1] | null = null;
      let directPose: PoseState | null = null;
      let directFeedback: ConstraintFeedback | null = null;
      if (selection.kind === 'torso') {
        command = { type: 'translateTorso', dx, dy };
      } else if (selection.kind === 'effector') {
        const point = computeJointPositions(options.pose).points[
          selection.effector
        ];
        const limb = {
          leftHand: 'leftArm',
          rightHand: 'rightArm',
          leftFoot: 'leftLeg',
          rightFoot: 'rightLeg',
        } as const;
        const result = solveTwoBoneIK(
          options.pose,
          limb[selection.effector],
          {
            x: point.x + dx,
            y: point.y + dy,
          },
          { constraintsEnabled: options.constraintsEnabled },
        );
        directPose = result.pose;
        directFeedback = result.clamped
          ? {
              active: true,
              violations: [
                {
                  part: selection.effector,
                  kind: 'coordinateLimit',
                  message: '手足の届く範囲に調整しました',
                },
              ],
            }
          : { active: false, violations: [] };
      } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        const joint =
          selection.kind === 'joint'
            ? selection.joint
            : segmentJoint[selection.segment];
        if (joint) {
          command = {
            type: 'rotateJoint',
            joint,
            deltaRadians: event.key === 'ArrowLeft' ? -rotation : rotation,
          };
        }
      }
      if (!command && !directPose) return;

      event.preventDefault();
      const result = command
        ? applyEditorCommand(options.pose, command, options.constraintsEnabled)
        : null;
      if (result && !result.ok) return;
      const pose = directPose ?? (result?.ok ? result.pose : options.pose);
      const feedback =
        directFeedback ??
        (result?.ok
          ? {
              active: result.violations.length > 0,
              violations: result.violations,
            }
          : { active: false, violations: [] });
      options.onConstraintFeedback(feedback);
      options.onCommitPose(pose, {
        source: 'keyboard',
        label: selectionLabel(selection),
        selectedPart: selectionPart(selection),
      });
    },
    [options],
  );
}
