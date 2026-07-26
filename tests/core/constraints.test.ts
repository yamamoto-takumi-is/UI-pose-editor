import { describe, expect, it } from 'vitest';
import {
  JOINT_IDS,
  JOINT_LIMITS,
  clampPose,
  clampPoseToSafetyLimits,
  createStandingPose,
} from '../../src/core';

describe('clampPose', () => {
  it('enforces every joint lower and upper limit', () => {
    for (const joint of JOINT_IDS) {
      const high = createStandingPose();
      high.joints[joint] = JOINT_LIMITS[joint].max + 0.1;
      expect(clampPose(high).pose.joints[joint]).toBeCloseTo(
        JOINT_LIMITS[joint].max,
      );

      const low = createStandingPose();
      low.joints[joint] = JOINT_LIMITS[joint].min - 0.1;
      expect(clampPose(low).pose.joints[joint]).toBeCloseTo(
        JOINT_LIMITS[joint].min,
      );
    }
  });

  it('replaces non-finite values and reports violations', () => {
    const pose = createStandingPose();
    pose.torso.x = Number.POSITIVE_INFINITY;
    pose.joints.neck = Number.NaN;
    const result = clampPose(pose);

    expect(result.clamped).toBe(true);
    expect(Number.isFinite(result.pose.torso.x)).toBe(true);
    expect(Number.isFinite(result.pose.joints.neck)).toBe(true);
    expect(result.violations).toHaveLength(2);
  });

  it('does not mutate the supplied pose', () => {
    const pose = createStandingPose();
    pose.joints.waist = 10;
    clampPose(pose);
    expect(pose.joints.waist).toBe(10);
  });

  it('retains wider but finite safety bounds when constraints are disabled', () => {
    const pose = createStandingPose();
    pose.joints.neck = 5;
    const result = clampPoseToSafetyLimits(pose);
    expect(result.pose.joints.neck).toBe(5);
    pose.joints.neck = 10;
    expect(clampPoseToSafetyLimits(pose).pose.joints.neck).toBeCloseTo(
      Math.PI * 2,
    );
  });
});
