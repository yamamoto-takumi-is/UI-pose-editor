import type {
  CharacterDimensions,
  IKOptions,
  IKResult,
  JointId,
  LimbId,
  Point,
  PoseState,
} from '../contracts';
import {
  clampPose,
  clampPoseToSafetyLimits,
  JOINT_LIMITS,
} from './constraints';
import { DEFAULT_DIMENSIONS } from './dimensions';
import { computeJointPositions } from './forwardKinematics';
import {
  clamp,
  distance,
  EPSILON,
  isFiniteNumber,
  shortestAngleDifference,
} from './math';
import { clonePose } from './standingPose';

interface LimbDefinition {
  basePoint: 'leftShoulder' | 'rightShoulder' | 'leftHip' | 'rightHip';
  firstJoint: JointId;
  secondJoint: JointId;
  firstLength: keyof Pick<CharacterDimensions, 'upperArm' | 'thigh'>;
  secondLength: keyof Pick<CharacterDimensions, 'forearm' | 'shin'>;
}

const LIMBS: Record<LimbId, LimbDefinition> = {
  leftArm: {
    basePoint: 'leftShoulder',
    firstJoint: 'leftShoulder',
    secondJoint: 'leftElbow',
    firstLength: 'upperArm',
    secondLength: 'forearm',
  },
  rightArm: {
    basePoint: 'rightShoulder',
    firstJoint: 'rightShoulder',
    secondJoint: 'rightElbow',
    firstLength: 'upperArm',
    secondLength: 'forearm',
  },
  leftLeg: {
    basePoint: 'leftHip',
    firstJoint: 'leftHip',
    secondJoint: 'leftKnee',
    firstLength: 'thigh',
    secondLength: 'shin',
  },
  rightLeg: {
    basePoint: 'rightHip',
    firstJoint: 'rightHip',
    secondJoint: 'rightKnee',
    firstLength: 'thigh',
    secondLength: 'shin',
  },
};

export function solveTwoBoneIK(
  pose: PoseState,
  limb: LimbId,
  target: Point,
  options: IKOptions = {},
): IKResult {
  if (
    !LIMBS[limb] ||
    !target ||
    !isFiniteNumber(target.x) ||
    !isFiniteNumber(target.y)
  ) {
    return {
      pose: clonePose(pose),
      reachedTarget: false,
      clamped: true,
      reason: 'invalidTarget',
    };
  }

  const definition = LIMBS[limb];
  const positions = computeJointPositions(pose);
  const base = positions.points[definition.basePoint];
  const firstLength = DEFAULT_DIMENSIONS[definition.firstLength];
  const secondLength = DEFAULT_DIMENSIONS[definition.secondLength];
  const maximum = firstLength + secondLength;
  const minimum = Math.abs(firstLength - secondLength);
  const requestedDistance = distance(base, target);
  let reason: IKResult['reason'];
  let solvedDistance = requestedDistance;
  if (requestedDistance > maximum) {
    solvedDistance = maximum;
    reason = 'tooFar';
  } else if (requestedDistance < minimum) {
    solvedDistance = minimum;
    reason = 'tooNear';
  }

  const currentParent = limb.endsWith('Leg')
    ? pose.torso.rotation + pose.joints.waist
    : pose.torso.rotation;
  const currentWorldFirst = currentParent + pose.joints[definition.firstJoint];
  const direction =
    requestedDistance > EPSILON
      ? Math.atan2(-(target.x - base.x), target.y - base.y)
      : currentWorldFirst;
  const cosineSecond = clamp(
    (solvedDistance ** 2 - firstLength ** 2 - secondLength ** 2) /
      (2 * firstLength * secondLength),
    -1,
    1,
  );
  const magnitudeSecond = Math.acos(cosineSecond);
  const candidates = ([1, -1] as const).map((sign) => {
    const second = sign * magnitudeSecond;
    const worldFirst =
      direction -
      Math.atan2(
        secondLength * Math.sin(second),
        firstLength + secondLength * Math.cos(second),
      );
    const first = shortestAngleDifference(currentParent, worldFirst);
    const withinLimits =
      first >= JOINT_LIMITS[definition.firstJoint].min &&
      first <= JOINT_LIMITS[definition.firstJoint].max &&
      second >= JOINT_LIMITS[definition.secondJoint].min &&
      second <= JOINT_LIMITS[definition.secondJoint].max;
    const matchesBend = sign === pose.bendHints[limb];
    const angleCost =
      Math.abs(
        shortestAngleDifference(pose.joints[definition.firstJoint], first),
      ) +
      Math.abs(
        shortestAngleDifference(pose.joints[definition.secondJoint], second),
      );
    return { first, second, sign, withinLimits, matchesBend, angleCost };
  });

  const constraintsEnabled = options.constraintsEnabled !== false;
  const preserveBend = options.preserveBend !== false;
  candidates.sort((left, right) => {
    if (constraintsEnabled && left.withinLimits !== right.withinLimits) {
      return left.withinLimits ? -1 : 1;
    }
    if (preserveBend && left.matchesBend !== right.matchesBend) {
      return left.matchesBend ? -1 : 1;
    }
    return left.angleCost - right.angleCost;
  });

  const selected = candidates[0];
  let next = clonePose(pose);
  next.joints[definition.firstJoint] = selected.first;
  next.joints[definition.secondJoint] = selected.second;
  next.bendHints[limb] = selected.sign;

  if (constraintsEnabled) {
    const constrained = clampPose(next);
    next = constrained.pose;
    if (constrained.clamped && !reason) reason = 'jointLimit';
  } else {
    next = clampPoseToSafetyLimits(next).pose;
  }

  const endPointName = limb.replace('Arm', 'Hand').replace('Leg', 'Foot') as
    'leftHand' | 'rightHand' | 'leftFoot' | 'rightFoot';
  const actual = computeJointPositions(next).points[endPointName];
  const reachedTarget = distance(actual, target) <= 1e-5;
  return {
    pose: next,
    reachedTarget,
    clamped: reason !== undefined,
    ...(reason ? { reason } : {}),
  };
}
