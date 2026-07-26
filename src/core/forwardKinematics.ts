import type {
  BodyPointId,
  CharacterDimensions,
  JointPositions,
  Point,
  PoseState,
} from '../contracts';
import { DEFAULT_DIMENSIONS } from './dimensions';
import { addPoints, rotatePoint, vectorAt } from './math';
import { createStandingPose } from './standingPose';

const SHOULDER_ANCHOR_DROP_RATIO = 0.08;

function safeDimensions(value: CharacterDimensions): CharacterDimensions {
  const fallback = DEFAULT_DIMENSIONS;
  const safe = (candidate: number, defaultValue: number) =>
    Number.isFinite(candidate) && candidate > 0 ? candidate : defaultValue;
  return {
    torsoWidth: safe(value.torsoWidth, fallback.torsoWidth),
    torsoHeight: safe(value.torsoHeight, fallback.torsoHeight),
    headRadius: safe(value.headRadius, fallback.headRadius),
    neckLength: safe(value.neckLength, fallback.neckLength),
    pelvisWidth: safe(value.pelvisWidth, fallback.pelvisWidth),
    upperArm: safe(value.upperArm, fallback.upperArm),
    forearm: safe(value.forearm, fallback.forearm),
    thigh: safe(value.thigh, fallback.thigh),
    shin: safe(value.shin, fallback.shin),
  };
}

export function computeJointPositions(
  pose: PoseState,
  dimensions: CharacterDimensions = DEFAULT_DIMENSIONS,
): JointPositions {
  const fallback = createStandingPose();
  const source =
    pose &&
    pose.torso &&
    pose.joints &&
    Number.isFinite(pose.torso.x) &&
    Number.isFinite(pose.torso.y) &&
    Number.isFinite(pose.torso.rotation)
      ? pose
      : fallback;
  const d = safeDimensions(dimensions);
  const center = { x: source.torso.x, y: source.torso.y };
  const rotation = source.torso.rotation;
  const joint = (id: keyof PoseState['joints']) =>
    Number.isFinite(source.joints?.[id])
      ? source.joints[id]
      : fallback.joints[id];
  const localToWorld = (point: Point) =>
    addPoints(center, rotatePoint(point, rotation));

  const points = {} as Record<BodyPointId, Point>;
  points.torsoCenter = center;
  points.torsoTopLeft = localToWorld({
    x: -d.torsoWidth / 2,
    y: -d.torsoHeight / 2,
  });
  points.torsoTopRight = localToWorld({
    x: d.torsoWidth / 2,
    y: -d.torsoHeight / 2,
  });
  points.torsoBottomLeft = localToWorld({
    x: -d.torsoWidth / 2,
    y: d.torsoHeight / 2,
  });
  points.torsoBottomRight = localToWorld({
    x: d.torsoWidth / 2,
    y: d.torsoHeight / 2,
  });
  points.neckBase = localToWorld({ x: 0, y: -d.torsoHeight / 2 });
  const headAngle = rotation + joint('neck');
  points.headCenter = addPoints(
    points.neckBase,
    vectorAt(headAngle + Math.PI, d.neckLength + d.headRadius),
  );

  // A person's left side appears on screen-right in a front view. Keep the
  // anchors on the torso sides, slightly below its square top corners.
  const shoulderY =
    -d.torsoHeight / 2 + d.torsoHeight * SHOULDER_ANCHOR_DROP_RATIO;
  points.leftShoulder = localToWorld({
    x: d.torsoWidth / 2,
    y: shoulderY,
  });
  points.rightShoulder = localToWorld({
    x: -d.torsoWidth / 2,
    y: shoulderY,
  });
  const leftUpperArm = rotation + joint('leftShoulder');
  const rightUpperArm = rotation + joint('rightShoulder');
  const leftForearm = leftUpperArm + joint('leftElbow');
  const rightForearm = rightUpperArm + joint('rightElbow');
  points.leftElbow = addPoints(
    points.leftShoulder,
    vectorAt(leftUpperArm, d.upperArm),
  );
  points.rightElbow = addPoints(
    points.rightShoulder,
    vectorAt(rightUpperArm, d.upperArm),
  );
  points.leftHand = addPoints(
    points.leftElbow,
    vectorAt(leftForearm, d.forearm),
  );
  points.rightHand = addPoints(
    points.rightElbow,
    vectorAt(rightForearm, d.forearm),
  );

  points.waistCenter = localToWorld({ x: 0, y: d.torsoHeight / 2 });
  const pelvisAngle = rotation + joint('waist');
  const pelvisOffset = rotatePoint({ x: d.pelvisWidth / 2, y: 0 }, pelvisAngle);
  points.leftHip = addPoints(points.waistCenter, pelvisOffset);
  points.rightHip = addPoints(points.waistCenter, {
    x: -pelvisOffset.x,
    y: -pelvisOffset.y,
  });
  const leftThigh = pelvisAngle + joint('leftHip');
  const rightThigh = pelvisAngle + joint('rightHip');
  const leftShin = leftThigh + joint('leftKnee');
  const rightShin = rightThigh + joint('rightKnee');
  points.leftKnee = addPoints(points.leftHip, vectorAt(leftThigh, d.thigh));
  points.rightKnee = addPoints(points.rightHip, vectorAt(rightThigh, d.thigh));
  points.leftFoot = addPoints(points.leftKnee, vectorAt(leftShin, d.shin));
  points.rightFoot = addPoints(points.rightKnee, vectorAt(rightShin, d.shin));

  return {
    points,
    segmentAngles: {
      head: headAngle,
      torso: rotation,
      leftUpperArm,
      leftForearm,
      rightUpperArm,
      rightForearm,
      leftThigh,
      leftShin,
      rightThigh,
      rightShin,
    },
  };
}
