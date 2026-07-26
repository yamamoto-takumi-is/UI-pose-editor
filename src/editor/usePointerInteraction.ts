import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  ConstraintFeedback,
  EditorSelection,
  Point,
  PoseCommitMeta,
  PoseState,
} from '../contracts';
import { computeJointPositions, solveTwoBoneIK } from '../core';
import { applyEditorCommand } from './applyEditorCommand';
import {
  handleFromId,
  jointPoint,
  segmentJoint,
  type HandleDefinition,
} from './hitTargets';

interface PointerInteractionOptions {
  pose: PoseState;
  viewBox: { x: number; y: number; size: number };
  disabled: boolean;
  constraintsEnabled: boolean;
  onPreviewPose(pose: PoseState | null): void;
  onCommitPose(pose: PoseState, meta: PoseCommitMeta): void;
  onSelectionChange(selection: EditorSelection | null): void;
  onConstraintFeedback(feedback: ConstraintFeedback): void;
}

interface DragState {
  pointerId: number;
  captureTarget: SVGSVGElement;
  handle: HandleDefinition;
  startPose: PoseState;
  startPoint: Point;
  latestPoint: Point;
  latestPose: PoseState;
  moved: boolean;
}

const inactiveFeedback: ConstraintFeedback = {
  active: false,
  violations: [],
};

function eventPoint(
  event: React.PointerEvent<SVGSVGElement>,
  viewBox: PointerInteractionOptions['viewBox'],
): Point {
  const svg = event.currentTarget;
  const ctm = svg.getScreenCTM?.();
  if (ctm && typeof DOMPoint !== 'undefined') {
    const transformed = new DOMPoint(
      event.clientX,
      event.clientY,
    ).matrixTransform(ctm.inverse());
    return { x: transformed.x, y: transformed.y };
  }
  const rect = svg.getBoundingClientRect();
  const width = rect.width || 800;
  const height = rect.height || 800;
  return {
    x: viewBox.x + ((event.clientX - rect.left) / width) * viewBox.size,
    y: viewBox.y + ((event.clientY - rect.top) / height) * viewBox.size,
  };
}

function angle(from: Point, to: Point): number {
  return Math.atan2(to.y - from.y, to.x - from.x);
}

function rotationPivot(drag: DragState): {
  point: Point;
} {
  const positions = computeJointPositions(drag.startPose);
  if (drag.handle.id === 'torsoRotation') {
    return { point: positions.points.torsoCenter };
  }
  if (drag.handle.selection.kind === 'joint') {
    return { point: positions.points[jointPoint[drag.handle.selection.joint]] };
  }
  if (drag.handle.selection.kind === 'segment') {
    const joint = segmentJoint[drag.handle.selection.segment];
    if (joint) {
      return { point: positions.points[jointPoint[joint]] };
    }
  }
  return { point: positions.points.torsoCenter };
}

function calculatePose(
  drag: DragState,
  point: Point,
  constraintsEnabled: boolean,
): {
  pose: PoseState;
  feedback: ConstraintFeedback;
} {
  let command: Parameters<typeof applyEditorCommand>[1];
  if (drag.handle.id === 'torso') {
    command = {
      type: 'translateTorso',
      dx: point.x - drag.startPoint.x,
      dy: point.y - drag.startPoint.y,
    };
  } else if (
    drag.handle.id === 'torsoRotation' ||
    drag.handle.id === 'torsoSurface'
  ) {
    const pivot = rotationPivot(drag).point;
    command = {
      type: 'rotateTorso',
      deltaRadians: angle(pivot, point) - angle(pivot, drag.startPoint),
    };
  } else if (drag.handle.selection.kind === 'effector') {
    const limb = {
      leftHand: 'leftArm',
      rightHand: 'rightArm',
      leftFoot: 'leftLeg',
      rightFoot: 'rightLeg',
    } as const;
    const result = solveTwoBoneIK(
      drag.startPose,
      limb[drag.handle.selection.effector],
      point,
      { constraintsEnabled },
    );
    return {
      pose: result.pose,
      feedback: result.clamped
        ? {
            active: true,
            violations: [
              {
                part: drag.handle.selectedPart,
                kind: 'coordinateLimit',
                message:
                  result.reason === 'tooNear'
                    ? '目標が関節に近すぎます'
                    : result.reason === 'jointLimit'
                      ? '関節の可動範囲に達しました'
                      : '手足の届く範囲に調整しました',
              },
            ],
          }
        : inactiveFeedback,
    };
  } else {
    const joint =
      drag.handle.selection.kind === 'joint'
        ? drag.handle.selection.joint
        : drag.handle.selection.kind === 'segment'
          ? segmentJoint[drag.handle.selection.segment]
          : undefined;
    if (!joint) return { pose: drag.startPose, feedback: inactiveFeedback };
    const pivot = rotationPivot(drag).point;
    command = {
      type: 'rotateJoint',
      joint,
      deltaRadians: angle(pivot, point) - angle(pivot, drag.startPoint),
    };
  }

  const result = applyEditorCommand(
    drag.startPose,
    command,
    constraintsEnabled,
  );
  if (!result.ok) {
    return {
      pose: drag.startPose,
      feedback: {
        active: true,
        violations: [
          {
            part: drag.handle.selectedPart,
            kind: 'nonFinite',
            message: result.errors[0] ?? '操作を適用できませんでした',
          },
        ],
      },
    };
  }
  return {
    pose: result.pose,
    feedback: {
      active: result.violations.length > 0,
      violations: result.violations,
    },
  };
}

export function usePointerInteraction(options: PointerInteractionOptions) {
  const dragRef = useRef<DragState | null>(null);
  const frameRef = useRef<number | null>(null);
  const [dragStartPose, setDragStartPose] = useState<PoseState | null>(null);
  const [ikTarget, setIkTarget] = useState<Point | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [feedback, setFeedback] =
    useState<ConstraintFeedback>(inactiveFeedback);

  const publish = useCallback(
    (point: Point) => {
      const drag = dragRef.current;
      if (!drag) return;
      const next = calculatePose(drag, point, options.constraintsEnabled);
      drag.latestPoint = point;
      drag.latestPose = next.pose;
      drag.moved ||=
        Math.hypot(point.x - drag.startPoint.x, point.y - drag.startPoint.y) >
        0.01;
      setFeedback(next.feedback);
      options.onConstraintFeedback(next.feedback);
      options.onPreviewPose(next.pose);
      if (drag.handle.selection.kind === 'effector') setIkTarget(point);
    },
    [options],
  );

  const clearFrame = useCallback(() => {
    if (frameRef.current !== null) {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    }
  }, []);

  const cancel = useCallback(() => {
    const drag = dragRef.current;
    if (!drag) return;
    clearFrame();
    dragRef.current = null;
    if (
      !drag.captureTarget.hasPointerCapture ||
      drag.captureTarget.hasPointerCapture(drag.pointerId)
    ) {
      drag.captureTarget.releasePointerCapture?.(drag.pointerId);
    }
    setDragStartPose(null);
    setIkTarget(null);
    setStatus(null);
    setFeedback(inactiveFeedback);
    options.onPreviewPose(null);
    options.onConstraintFeedback(inactiveFeedback);
  }, [clearFrame, options]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || !dragRef.current) return;
      event.preventDefault();
      cancel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [cancel]);

  useEffect(() => () => clearFrame(), [clearFrame]);

  const onPointerDown = useCallback(
    (event: React.PointerEvent<SVGSVGElement>) => {
      if (options.disabled || event.button !== 0 || dragRef.current) return;
      const target = event.target;
      if (!(target instanceof Element)) return;
      const handleElement = target.closest<SVGElement>('[data-handle]');
      const handle = handleFromId(handleElement?.dataset.handle ?? '');
      if (!handle) return;
      event.preventDefault();
      const point = eventPoint(event, options.viewBox);
      event.currentTarget.setPointerCapture?.(event.pointerId);
      dragRef.current = {
        pointerId: event.pointerId,
        captureTarget: event.currentTarget,
        handle,
        startPose: options.pose,
        startPoint: point,
        latestPoint: point,
        latestPose: options.pose,
        moved: false,
      };
      setDragStartPose(options.pose);
      setStatus(handle.label);
      if (handle.selection.kind === 'effector') setIkTarget(point);
      options.onSelectionChange(handle.selection);
    },
    [options],
  );

  const onPointerMove = useCallback(
    (event: React.PointerEvent<SVGSVGElement>) => {
      const drag = dragRef.current;
      if (!drag || event.pointerId !== drag.pointerId) return;
      drag.latestPoint = eventPoint(event, options.viewBox);
      if (frameRef.current !== null) return;
      frameRef.current = requestAnimationFrame(() => {
        frameRef.current = null;
        if (dragRef.current === drag) publish(drag.latestPoint);
      });
    },
    [options.viewBox, publish],
  );

  const onPointerUp = useCallback(
    (event: React.PointerEvent<SVGSVGElement>) => {
      const drag = dragRef.current;
      if (!drag || event.pointerId !== drag.pointerId) return;
      event.preventDefault();
      clearFrame();
      const point = eventPoint(event, options.viewBox);
      const distance = Math.hypot(
        point.x - drag.startPoint.x,
        point.y - drag.startPoint.y,
      );
      if (distance > 0.01) publish(point);
      const completed = dragRef.current;
      dragRef.current = null;
      setDragStartPose(null);
      setIkTarget(null);
      setStatus(null);
      setFeedback(inactiveFeedback);
      options.onPreviewPose(null);
      options.onConstraintFeedback(inactiveFeedback);
      if (completed?.moved) {
        options.onCommitPose(completed.latestPose, {
          source: 'pointer',
          label: completed.handle.label,
          selectedPart: completed.handle.selectedPart,
        });
      }
      if (
        !completed?.captureTarget.hasPointerCapture ||
        completed.captureTarget.hasPointerCapture(event.pointerId)
      ) {
        completed?.captureTarget.releasePointerCapture?.(event.pointerId);
      }
    },
    [clearFrame, options, publish],
  );

  const onPointerCancel = useCallback(
    (event: React.PointerEvent<SVGSVGElement>) => {
      if (dragRef.current?.pointerId === event.pointerId) cancel();
    },
    [cancel],
  );

  const onLostPointerCapture = useCallback(
    (event: React.PointerEvent<SVGSVGElement>) => {
      if (dragRef.current?.pointerId === event.pointerId) cancel();
    },
    [cancel],
  );

  return {
    eventHandlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel,
      onLostPointerCapture,
    },
    dragStartPose,
    ikTarget,
    status,
    feedback,
    cancel,
  };
}
