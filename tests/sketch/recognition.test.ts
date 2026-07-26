import { DeterministicSketchRecognizer } from '../../src/sketch';
import { computeJointPositions, validatePose } from '../../src/core';
import type { SketchOverlayItem } from '../../src/contracts';
import { basePose } from './fixtures/basePose';
import {
  continuousStroke,
  asymmetricFullBodyStrokes,
  detachedArmStrokes,
  fullBodyStrokes,
  headlessStrokes,
  missingArmStrokes,
} from './fixtures/fullBody';

const recognizer = new DeterministicSketchRecognizer();

describe('deterministic full-body recognition', () => {
  it('recognizes a head, torso and four limbs with labeled overlays', () => {
    const result = recognizer.recognize(fullBodyStrokes, basePose);

    expect(result.candidates).toHaveLength(1);
    expect(result.candidates[0]!.changedParts).toEqual(
      expect.arrayContaining([
        'torso',
        'leftArm',
        'rightArm',
        'leftLeg',
        'rightLeg',
      ]),
    );
    expect(result.overlay.map((item) => item.label)).toEqual(
      expect.arrayContaining([
        '頭',
        '胴体',
        '人物の左腕',
        '人物の右腕',
        '人物の左脚',
        '人物の右脚',
      ]),
    );
    expect(result.warnings).not.toContain(
      '胴体に届かない線を最寄りの肩または股へ補正しました',
    );
  });

  it('is insensitive to stroke order and returns finite bounded poses', () => {
    const forward = recognizer.recognize(fullBodyStrokes, basePose);
    const reverse = recognizer.recognize(
      [...fullBodyStrokes].reverse(),
      basePose,
    );

    expect(reverse.candidates[0]!.pose).toEqual(forward.candidates[0]!.pose);
    for (const candidate of forward.candidates) {
      expect(validatePose(candidate.pose).ok).toBe(true);
      expect(Object.values(candidate.pose.joints).every(Number.isFinite)).toBe(
        true,
      );
      expect(Number.isFinite(candidate.pose.torso.rotation)).toBe(true);
    }
  });

  it('warns and preserves only missing body parts from the base pose', () => {
    const headless = recognizer.recognize(headlessStrokes, basePose);
    const missingArm = recognizer.recognize(missingArmStrokes, basePose);

    expect(headless.candidates.length).toBeGreaterThan(0);
    expect(headless.warnings).toContain('頭を認識できませんでした');
    expect(
      missingArm.warnings.some((warning) => warning.includes('腕が不足')),
    ).toBe(true);
    expect(missingArm.candidates[0]!.pose.joints.leftShoulder).toBe(
      basePose.joints.leftShoulder,
    );
  });

  it('handles a continuous line and ignores extremely short noise', () => {
    const result = recognizer.recognize(
      [
        ...continuousStroke,
        {
          id: 'noise',
          points: [
            { x: 1, y: 1 },
            { x: 2, y: 1 },
          ],
          startedAt: 0,
          endedAt: 1,
        },
      ],
      basePose,
    );

    expect(result.warnings).toContain('短すぎる線をノイズとして無視しました');
    expect(result.candidates.length).toBeLessThanOrEqual(3);
  });

  it('keeps input overlay and applied candidate sides aligned', () => {
    const result = recognizer.recognize(asymmetricFullBodyStrokes, basePose);
    const candidate = result.candidates[0]!;
    const positions = computeJointPositions(candidate.pose).points;
    const overlayTargets = Object.fromEntries(
      result.overlay
        .filter((item) => item.kind === 'target')
        .map((item) => [item.id, item.point]),
    );
    const headCenter = result.overlay.find(
      (item): item is Extract<SketchOverlayItem, { kind: 'point' }> =>
        item.id === 'head-center' && item.kind === 'point',
    );
    const torsoPath = result.overlay.find(
      (item): item is Extract<SketchOverlayItem, { kind: 'path' }> =>
        item.id === 'recognized-torso' && item.kind === 'path',
    );

    expect(headCenter && headCenter.point.x).toBe(162);
    expect(torsoPath && torsoPath.points[0]).toEqual({ x: 148, y: 102 });
    expect(overlayTargets['rightArm-target']).toEqual({ x: 58, y: 42 });
    expect(overlayTargets['leftArm-target']).toEqual({ x: 302, y: 194 });
    expect(overlayTargets['rightLeg-target']).toEqual({ x: 70, y: 322 });
    expect(overlayTargets['leftLeg-target']).toEqual({ x: 276, y: 388 });

    expect(positions.rightHand.x).toBeLessThan(candidate.pose.torso.x);
    expect(positions.headCenter.x).toBeLessThan(candidate.pose.torso.x);
    expect(positions.rightHand.y).toBeLessThan(positions.rightShoulder.y);
    expect(positions.leftHand.x).toBeGreaterThan(candidate.pose.torso.x);
    expect(positions.leftHand.y).toBeGreaterThan(positions.leftShoulder.y);
    expect(positions.rightFoot.x).toBeLessThan(candidate.pose.torso.x);
    expect(positions.leftFoot.x).toBeGreaterThan(candidate.pose.torso.x);
  });

  it('normalizes limbs drawn from the hand or foot back toward the torso', () => {
    const reversed = asymmetricFullBodyStrokes.map((stroke, index) =>
      index >= 2 ? { ...stroke, points: [...stroke.points].reverse() } : stroke,
    );
    const forwardPose = recognizer.recognize(
      asymmetricFullBodyStrokes,
      basePose,
    ).candidates[0]!.pose;
    const reversedPose = recognizer.recognize(reversed, basePose).candidates[0]!
      .pose;

    expect(reversedPose.joints).toEqual(forwardPose.joints);
    expect(reversedPose.bendHints).toEqual(forwardPose.bendHints);
  });

  it('exposes neck, shoulder and hip anchors and follows every proximal direction', () => {
    const result = recognizer.recognize(asymmetricFullBodyStrokes, basePose);
    const points = computeJointPositions(result.candidates[0]!.pose).points;
    const anchors = Object.fromEntries(
      result.overlay
        .filter(
          (item): item is Extract<SketchOverlayItem, { kind: 'point' }> =>
            item.kind === 'point' && item.id.endsWith('-anchor'),
        )
        .map((item) => [item.id, item.point]),
    );

    expect(Object.keys(anchors)).toEqual(
      expect.arrayContaining([
        'neck-anchor',
        'leftArm-anchor',
        'rightArm-anchor',
        'leftLeg-anchor',
        'rightLeg-anchor',
      ]),
    );
    expect(anchors['neck-anchor']).toEqual(
      expect.objectContaining({ x: expect.closeTo(180, 0) }),
    );
    expect(anchors['leftArm-anchor']!.x).toBeGreaterThan(
      anchors['rightArm-anchor']!.x,
    );
    expect(anchors['leftLeg-anchor']!.x).toBeGreaterThan(
      anchors['rightLeg-anchor']!.x,
    );

    expect(points.rightElbow.x).toBeLessThan(points.rightShoulder.x);
    expect(points.rightElbow.y).toBeLessThan(points.rightShoulder.y);
    expect(points.leftElbow.x).toBeGreaterThan(points.leftShoulder.x);
    expect(points.leftElbow.y).toBeGreaterThan(points.leftShoulder.y);
    expect(points.rightKnee.x).toBeLessThan(points.rightHip.x);
    expect(points.rightKnee.y).toBeGreaterThan(points.rightHip.y);
    expect(points.leftKnee.x).toBeGreaterThan(points.leftHip.x);
    expect(points.leftKnee.y).toBeGreaterThan(points.leftHip.y);
  });

  it('shows a snapped attachment when a limb does not reach the torso', () => {
    const result = recognizer.recognize(detachedArmStrokes, basePose);
    const arm = result.overlay.find(
      (item): item is Extract<SketchOverlayItem, { kind: 'path' }> =>
        item.kind === 'path' && item.id === 'recognized-rightArm',
    );
    const shoulder = result.overlay.find(
      (item): item is Extract<SketchOverlayItem, { kind: 'point' }> =>
        item.kind === 'point' && item.id === 'rightArm-anchor',
    );

    expect(arm).toBeDefined();
    expect(shoulder).toBeDefined();
    expect(arm!.points[0]).toEqual(shoulder!.point);
    expect(arm!.points[1]).toEqual({ x: 118, y: 102 });
    expect(result.warnings).toContain(
      '胴体に届かない線を最寄りの肩または股へ補正しました',
    );
  });
});
