import { describe, expect, it } from 'vitest';
import {
  DEFAULT_DIMENSIONS,
  computeJointPositions,
  createStandingPose,
  distance,
} from '../../src/core';

describe('computeJointPositions', () => {
  it('creates a symmetric standing pose and preserves fixed limb lengths', () => {
    const result = computeJointPositions(createStandingPose());
    const { points } = result;

    expect(points.leftShoulder.x - 400).toBeCloseTo(
      400 - points.rightShoulder.x,
    );
    expect(points.leftHand.x - 400).toBeCloseTo(400 - points.rightHand.x);
    expect(distance(points.leftShoulder, points.leftElbow)).toBeCloseTo(
      DEFAULT_DIMENSIONS.upperArm,
    );
    expect(distance(points.leftElbow, points.leftHand)).toBeCloseTo(
      DEFAULT_DIMENSIONS.forearm,
    );
    expect(distance(points.leftHip, points.leftKnee)).toBeCloseTo(
      DEFAULT_DIMENSIONS.thigh,
    );
    expect(distance(points.leftKnee, points.leftFoot)).toBeCloseTo(
      DEFAULT_DIMENSIONS.shin,
    );
  });

  it('translates every point by the torso displacement', () => {
    const pose = createStandingPose();
    const before = computeJointPositions(pose);
    pose.torso.x += 37;
    pose.torso.y -= 19;
    const after = computeJointPositions(pose);

    for (const point of Object.keys(before.points) as Array<
      keyof typeof before.points
    >) {
      expect(after.points[point].x - before.points[point].x).toBeCloseTo(37);
      expect(after.points[point].y - before.points[point].y).toBeCloseTo(-19);
    }
  });

  it('preserves distances from the torso center under torso rotation', () => {
    const pose = createStandingPose();
    const before = computeJointPositions(pose);
    pose.torso.rotation = 1.1;
    const after = computeJointPositions(pose);

    for (const point of Object.keys(before.points) as Array<
      keyof typeof before.points
    >) {
      expect(
        distance(after.points.torsoCenter, after.points[point]),
      ).toBeCloseTo(distance(before.points.torsoCenter, before.points[point]));
    }
  });

  it('keeps its output finite when a runtime joint value is non-finite', () => {
    const pose = createStandingPose();
    pose.joints.leftElbow = Number.NaN;
    const result = computeJointPositions(pose);
    for (const point of Object.values(result.points)) {
      expect(Number.isFinite(point.x)).toBe(true);
      expect(Number.isFinite(point.y)).toBe(true);
    }
  });
});
