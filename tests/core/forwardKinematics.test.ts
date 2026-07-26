import { describe, expect, it } from 'vitest';
import {
  DEFAULT_DIMENSIONS,
  computeJointPositions,
  createStandingPose,
  distance,
} from '../../src/core';

describe('computeJointPositions', () => {
  it('places symmetric shoulder anchors slightly below the torso top corners', () => {
    const { points } = computeJointPositions(createStandingPose());

    expect(points.leftShoulder.x).toBeCloseTo(points.torsoTopRight.x);
    expect(points.rightShoulder.x).toBeCloseTo(points.torsoTopLeft.x);
    expect(points.leftShoulder.y).toBeGreaterThan(points.torsoTopRight.y);
    expect(points.rightShoulder.y).toBeGreaterThan(points.torsoTopLeft.y);
    expect(points.leftShoulder.y).toBeLessThan(points.torsoCenter.y);
    expect(points.rightShoulder.y).toBeLessThan(points.torsoCenter.y);
    expect(points.leftShoulder.y).toBeCloseTo(points.rightShoulder.y);
    expect(points.leftShoulder.x - points.torsoCenter.x).toBeCloseTo(
      points.torsoCenter.x - points.rightShoulder.x,
    );
  });

  it('creates a symmetric standing pose and preserves fixed limb lengths', () => {
    const result = computeJointPositions(createStandingPose());
    const { points } = result;

    expect(points.leftShoulder.x - 400).toBeCloseTo(
      400 - points.rightShoulder.x,
    );
    expect(points.leftHand.x - 400).toBeCloseTo(400 - points.rightHand.x);
    expect(points.leftElbow.y).toBeCloseTo(points.rightElbow.y);
    expect(points.leftHand.y).toBeCloseTo(points.rightHand.y);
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
    expect(distance(points.leftHip, points.leftKnee)).toBeCloseTo(
      DEFAULT_DIMENSIONS.thigh,
    );
    expect(distance(points.leftKnee, points.leftFoot)).toBeCloseTo(
      DEFAULT_DIMENSIONS.shin,
    );
    expect(DEFAULT_DIMENSIONS.forearm).toBeGreaterThan(
      DEFAULT_DIMENSIONS.upperArm,
    );
  });

  it('opens both arms away from the torso without overlapping its joints', () => {
    const { points } = computeJointPositions(createStandingPose());
    const torsoRight = points.torsoTopRight.x;
    const torsoLeft = points.torsoTopLeft.x;

    expect(points.leftElbow.x).toBeGreaterThan(torsoRight);
    expect(points.leftHand.x).toBeGreaterThan(points.leftElbow.x);
    expect(points.rightElbow.x).toBeLessThan(torsoLeft);
    expect(points.rightHand.x).toBeLessThan(points.rightElbow.x);

    const articulatedPoints = [
      points.leftShoulder,
      points.leftElbow,
      points.leftHand,
      points.rightShoulder,
      points.rightElbow,
      points.rightHand,
      points.leftHip,
      points.leftKnee,
      points.leftFoot,
      points.rightHip,
      points.rightKnee,
      points.rightFoot,
    ];
    for (let left = 0; left < articulatedPoints.length; left += 1) {
      for (let right = left + 1; right < articulatedPoints.length; right += 1) {
        expect(
          distance(articulatedPoints[left], articulatedPoints[right]),
        ).toBeGreaterThan(1);
      }
    }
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
