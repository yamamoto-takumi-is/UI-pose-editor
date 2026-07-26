import { describe, expect, it } from 'vitest';
import {
  DEFAULT_DIMENSIONS,
  POSE_TEMPLATES,
  clampPose,
  computeJointPositions,
  createStandingPose,
  distance,
  getPoseTemplate,
  validatePose,
} from '../../src/core';

describe('pose templates', () => {
  it('provides four distinct valid, described poses', () => {
    const ids = ['standing', 'clark', 'running', 'shiko'] as const;
    expect(Object.keys(POSE_TEMPLATES).sort()).toEqual([...ids].sort());
    const serialized = new Set<string>();
    for (const id of ids) {
      const template = getPoseTemplate(id);
      expect(template.description.length).toBeGreaterThan(8);
      expect(validatePose(template.pose).ok).toBe(true);
      expect(clampPose(template.pose).clamped).toBe(false);
      const points = computeJointPositions(template.pose).points;
      for (const point of Object.values(points)) {
        expect(Number.isFinite(point.x)).toBe(true);
        expect(Number.isFinite(point.y)).toBe(true);
      }
      expect(distance(points.leftShoulder, points.leftElbow)).toBeCloseTo(
        DEFAULT_DIMENSIONS.upperArm,
      );
      expect(distance(points.leftElbow, points.leftHand)).toBeCloseTo(
        DEFAULT_DIMENSIONS.forearm,
      );
      expect(distance(points.rightShoulder, points.rightElbow)).toBeCloseTo(
        DEFAULT_DIMENSIONS.upperArm,
      );
      expect(distance(points.rightElbow, points.rightHand)).toBeCloseTo(
        DEFAULT_DIMENSIONS.forearm,
      );
      serialized.add(JSON.stringify(template.pose));
    }
    expect(serialized.size).toBe(ids.length);
  });

  it('uses the natural standing pose for reset and points Clark rightward arm outward', () => {
    expect(getPoseTemplate('standing').pose).toEqual(createStandingPose());

    const { points } = computeJointPositions(getPoseTemplate('clark').pose);
    expect(points.rightHand.x).toBeLessThan(points.rightShoulder.x);
    expect(points.rightHand.y).toBeLessThan(points.rightShoulder.y);
    expect(points.leftHand.x).toBeGreaterThan(points.leftShoulder.x);
  });

  it('keeps the running template contralateral without mirroring character sides', () => {
    const { points } = computeJointPositions(getPoseTemplate('running').pose);

    // Character-right is screen-left in the front view. Its raised arm pairs
    // with the character-left (screen-right) raised leg.
    expect(points.rightHand.x).toBeLessThan(points.rightShoulder.x);
    expect(points.rightHand.y).toBeLessThan(points.leftHand.y);
    expect(points.leftKnee.x).toBeGreaterThan(points.leftHip.x);
    expect(points.leftKnee.y).toBeLessThan(points.rightKnee.y);

    expect(points.leftHand.x).toBeGreaterThan(points.leftShoulder.x);
    expect(points.rightKnee.x).toBeLessThan(points.rightHip.x);
    expect(points.leftKnee.x).toBeGreaterThan(points.torsoCenter.x);
    expect(points.rightKnee.x).toBeLessThan(points.torsoCenter.x);
  });

  it('returns defensive pose copies', () => {
    const first = getPoseTemplate('clark');
    first.pose.joints.neck = 0.5;
    expect(getPoseTemplate('clark').pose.joints.neck).not.toBe(0.5);
  });
});
