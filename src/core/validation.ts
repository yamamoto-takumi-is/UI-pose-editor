import type { PoseState, PoseValidationResult } from '../contracts';
import { isFiniteNumber } from './math';
import { JOINT_IDS, LIMB_IDS } from './standingPose';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function validatePose(value: unknown): PoseValidationResult {
  try {
    const errors: string[] = [];
    if (!isRecord(value))
      return { ok: false, errors: ['Pose must be an object.'] };
    if (value.version !== 1) errors.push('Pose version must be 1.');
    const torso = value.torso;
    const joints = value.joints;
    const bendHints = value.bendHints;
    if (!isRecord(torso)) {
      errors.push('Pose torso must be an object.');
    } else {
      for (const key of ['x', 'y', 'rotation'] as const) {
        if (!isFiniteNumber(torso[key])) {
          errors.push(`Torso ${key} must be a finite number.`);
        }
      }
    }
    if (!isRecord(joints)) {
      errors.push('Pose joints must be an object.');
    } else {
      for (const joint of JOINT_IDS) {
        if (!isFiniteNumber(joints[joint])) {
          errors.push(`${joint} must be a finite number.`);
        }
      }
    }
    if (!isRecord(bendHints)) {
      errors.push('Pose bendHints must be an object.');
    } else {
      for (const limb of LIMB_IDS) {
        if (bendHints[limb] !== -1 && bendHints[limb] !== 1) {
          errors.push(`${limb} bend hint must be -1 or 1.`);
        }
      }
    }
    if (errors.length > 0) return { ok: false, errors };
    return {
      ok: true,
      pose: {
        version: 1,
        torso: {
          x: (torso as Record<string, number>).x,
          y: (torso as Record<string, number>).y,
          rotation: (torso as Record<string, number>).rotation,
        },
        joints: Object.fromEntries(
          JOINT_IDS.map((joint) => [
            joint,
            (joints as Record<string, number>)[joint],
          ]),
        ) as PoseState['joints'],
        bendHints: Object.fromEntries(
          LIMB_IDS.map((limb) => [
            limb,
            (bendHints as Record<string, -1 | 1>)[limb],
          ]),
        ) as PoseState['bendHints'],
      },
    };
  } catch {
    return { ok: false, errors: ['Pose could not be inspected safely.'] };
  }
}
