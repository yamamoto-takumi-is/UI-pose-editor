import {
  computeJointPositions,
  DEFAULT_DIMENSIONS,
  distance,
  JOINT_LIMITS,
} from '../../src/core';
import type { LimbId, Point } from '../../src/contracts';
import { inferSkeleton } from '../../src/sketch/inferSkeleton';
import { poseFromSkeleton } from '../../src/sketch/poseFromSkeleton';
import { asymmetricFullBodyStrokes } from './fixtures/fullBody';
import { basePose } from './fixtures/basePose';

function directionAngle(from: Point, to: Point): number {
  return Math.atan2(-(to.x - from.x), to.y - from.y);
}

const segmentIds = {
  leftArm: ['leftUpperArm', 'leftForearm'],
  rightArm: ['rightUpperArm', 'rightForearm'],
  leftLeg: ['leftThigh', 'leftShin'],
  rightLeg: ['rightThigh', 'rightShin'],
} as const;

describe('poseFromSkeleton', () => {
  it('projects both recognized bone directions onto the fixed-length model', () => {
    const skeleton = inferSkeleton(asymmetricFullBodyStrokes);
    const result = poseFromSkeleton(skeleton, basePose);
    const positions = computeJointPositions(result.pose);

    (Object.keys(segmentIds) as LimbId[]).forEach((limb) => {
      const detection = skeleton.limbs[limb]!;
      const [firstSegment, secondSegment] = segmentIds[limb];

      expect(positions.segmentAngles[firstSegment]).toBeCloseTo(
        directionAngle(detection.anchor, detection.joint),
        10,
      );
      expect(positions.segmentAngles[secondSegment]).toBeCloseTo(
        directionAngle(detection.joint, detection.target),
        10,
      );
    });

    expect(
      distance(positions.points.leftShoulder, positions.points.leftElbow),
    ).toBeCloseTo(DEFAULT_DIMENSIONS.upperArm, 10);
    expect(
      distance(positions.points.leftElbow, positions.points.leftHand),
    ).toBeCloseTo(DEFAULT_DIMENSIONS.forearm, 10);
    expect(
      distance(positions.points.rightHip, positions.points.rightKnee),
    ).toBeCloseTo(DEFAULT_DIMENSIONS.thigh, 10);
    expect(
      distance(positions.points.rightKnee, positions.points.rightFoot),
    ).toBeCloseTo(DEFAULT_DIMENSIONS.shin, 10);
  });

  it('clamps projected joint directions to the shared pose constraints', () => {
    const skeleton = inferSkeleton(asymmetricFullBodyStrokes);
    const detection = skeleton.limbs.leftArm!;
    const torsoDirection = Math.atan2(
      skeleton.torso!.bottom.y - skeleton.torso!.top.y,
      skeleton.torso!.bottom.x - skeleton.torso!.top.x,
    );
    const torsoRotation = torsoDirection - Math.PI / 2;
    const forbiddenDirection = torsoRotation + Math.PI;
    const pointAt = (origin: Point, angle: number, length: number): Point => ({
      x: origin.x - Math.sin(angle) * length,
      y: origin.y + Math.cos(angle) * length,
    });
    const joint = pointAt(detection.anchor, forbiddenDirection, 40);
    const target = pointAt(joint, forbiddenDirection, 40);
    const extreme = {
      ...skeleton,
      limbs: {
        ...skeleton.limbs,
        leftArm: { ...detection, joint, target },
      },
    };

    const result = poseFromSkeleton(extreme, basePose);

    expect(result.pose.joints.leftShoulder).toBe(JOINT_LIMITS.leftShoulder.max);
    expect(result.pose.joints.leftElbow).toBeCloseTo(0, 10);
  });
});
