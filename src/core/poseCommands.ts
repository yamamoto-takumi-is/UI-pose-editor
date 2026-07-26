import type {
  CommandResult,
  ConstraintViolation,
  EndEffectorId,
  LimbId,
  PoseCommand,
  PoseState,
} from '../contracts';
import { clampPose } from './constraints';
import { solveTwoBoneIK } from './inverseKinematics';
import { isFiniteNumber } from './math';
import { getPoseTemplate } from './poseTemplates';
import { clonePose } from './standingPose';
import { validatePose } from './validation';

const EFFECTOR_LIMBS: Record<EndEffectorId, LimbId> = {
  leftHand: 'leftArm',
  rightHand: 'rightArm',
  leftFoot: 'leftLeg',
  rightFoot: 'rightLeg',
};

export function applyPoseCommands(
  pose: PoseState,
  commands: readonly PoseCommand[],
): CommandResult {
  const validated = validatePose(pose);
  if (!validated.ok) return validated;
  if (!Array.isArray(commands)) {
    return { ok: false, errors: ['Commands must be an array.'] };
  }

  let next = clonePose(validated.pose);
  const operationViolations: ConstraintViolation[] = [];
  try {
    for (const command of commands) {
      if (!command || typeof command !== 'object') {
        return { ok: false, errors: ['Each command must be an object.'] };
      }
      switch (command.type) {
        case 'translateTorso':
          if (!isFiniteNumber(command.dx) || !isFiniteNumber(command.dy)) {
            return { ok: false, errors: ['Torso translation must be finite.'] };
          }
          next.torso.x += command.dx;
          next.torso.y += command.dy;
          break;
        case 'rotateTorso':
          if (!isFiniteNumber(command.deltaRadians)) {
            return { ok: false, errors: ['Torso rotation must be finite.'] };
          }
          next.torso.rotation += command.deltaRadians;
          break;
        case 'rotateJoint': {
          const joint = command.joint as keyof PoseState['joints'];
          if (
            !(joint in next.joints) ||
            !isFiniteNumber(command.deltaRadians)
          ) {
            return {
              ok: false,
              errors: ['Joint rotation command is invalid.'],
            };
          }
          next.joints[joint] += command.deltaRadians;
          break;
        }
        case 'setJoint': {
          const joint = command.joint as keyof PoseState['joints'];
          if (!(joint in next.joints) || !isFiniteNumber(command.radians)) {
            return { ok: false, errors: ['Set-joint command is invalid.'] };
          }
          next.joints[joint] = command.radians;
          break;
        }
        case 'moveEffector': {
          const effector = command.effector as EndEffectorId;
          const limb = EFFECTOR_LIMBS[effector];
          if (
            !limb ||
            !command.target ||
            !isFiniteNumber(command.target.x) ||
            !isFiniteNumber(command.target.y)
          ) {
            return { ok: false, errors: ['Effector target is invalid.'] };
          }
          const ikResult = solveTwoBoneIK(next, limb, command.target);
          next = ikResult.pose;
          if (ikResult.clamped) {
            operationViolations.push({
              part: command.effector as EndEffectorId,
              kind:
                ikResult.reason === 'jointLimit'
                  ? 'jointLimit'
                  : 'coordinateLimit',
              message: `${command.effector} could not reach the requested target.`,
            });
          }
          break;
        }
        case 'applyTemplate':
          if (
            !['standing', 'clark', 'running', 'shiko'].includes(
              command.templateId,
            )
          ) {
            return { ok: false, errors: ['Pose template is invalid.'] };
          }
          next = getPoseTemplate(command.templateId).pose;
          break;
        default:
          return { ok: false, errors: ['Unknown pose command.'] };
      }
    }
  } catch {
    return {
      ok: false,
      errors: ['Pose commands could not be applied safely.'],
    };
  }
  const constrained = clampPose(next);
  return {
    ok: true,
    pose: constrained.pose,
    violations: [...operationViolations, ...constrained.violations],
  };
}
