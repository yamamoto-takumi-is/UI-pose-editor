import { describe, expect, it } from 'vitest';
import {
  DEFAULT_DIMENSIONS,
  computeJointPositions,
  createStandingPose,
  distance,
  solveTwoBoneIK,
} from '../../src/core';

describe('solveTwoBoneIK', () => {
  it('places an end effector at an attainable target without mutating input', () => {
    const pose = createStandingPose();
    const original = structuredClone(pose);
    const base = computeJointPositions(pose).points.leftShoulder;
    const target = { x: base.x + 100, y: base.y + 150 };
    const result = solveTwoBoneIK(pose, 'leftArm', target);

    expect(result.reachedTarget).toBe(true);
    expect(result.clamped).toBe(false);
    expect(
      distance(computeJointPositions(result.pose).points.leftHand, target),
    ).toBeLessThan(1e-5);
    expect(pose).toEqual(original);
  });

  it('projects an unreachable target to maximum extension', () => {
    const pose = createStandingPose();
    const base = computeJointPositions(pose).points.rightHip;
    const result = solveTwoBoneIK(pose, 'rightLeg', {
      x: base.x,
      y: base.y + 2_000,
    });
    const foot = computeJointPositions(result.pose).points.rightFoot;

    expect(result.reachedTarget).toBe(false);
    expect(result.clamped).toBe(true);
    expect(result.reason).toBe('tooFar');
    expect(distance(base, foot)).toBeCloseTo(
      DEFAULT_DIMENSIONS.thigh + DEFAULT_DIMENSIONS.shin,
    );
  });

  it('preserves the selected bend side across nearby targets', () => {
    let pose = createStandingPose();
    pose.bendHints.leftArm = -1;
    const base = computeJointPositions(pose).points.leftShoulder;
    for (const x of [80, 82, 84, 86]) {
      const result = solveTwoBoneIK(pose, 'leftArm', {
        x: base.x + x,
        y: base.y + 150,
      });
      expect(result.pose.bendHints.leftArm).toBe(-1);
      expect(Math.sign(result.pose.joints.leftElbow)).toBe(-1);
      pose = result.pose;
    }
  });

  it('returns a typed failure for a non-finite target', () => {
    const pose = createStandingPose();
    const result = solveTwoBoneIK(pose, 'leftArm', { x: Number.NaN, y: 1 });
    expect(result).toMatchObject({
      reachedTarget: false,
      clamped: true,
      reason: 'invalidTarget',
    });
  });
});
