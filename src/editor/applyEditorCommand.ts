import type { CommandResult, PoseCommand, PoseState } from '../contracts';
import { applyPoseCommands, clampPoseToSafetyLimits } from '../core';

type DirectEditorCommand = Extract<
  PoseCommand,
  { type: 'translateTorso' } | { type: 'rotateTorso' } | { type: 'rotateJoint' }
>;

export function applyEditorCommand(
  pose: PoseState,
  command: DirectEditorCommand,
  constraintsEnabled: boolean,
): CommandResult {
  if (constraintsEnabled) return applyPoseCommands(pose, [command]);

  const next: PoseState = {
    ...pose,
    torso: { ...pose.torso },
    joints: { ...pose.joints },
    bendHints: { ...pose.bendHints },
  };
  switch (command.type) {
    case 'translateTorso':
      next.torso.x += command.dx;
      next.torso.y += command.dy;
      break;
    case 'rotateTorso':
      next.torso.rotation += command.deltaRadians;
      break;
    case 'rotateJoint':
      next.joints[command.joint] += command.deltaRadians;
      break;
  }
  const safe = clampPoseToSafetyLimits(next);
  return { ok: true, pose: safe.pose, violations: safe.violations };
}
