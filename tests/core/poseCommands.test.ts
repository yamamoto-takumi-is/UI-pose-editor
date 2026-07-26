import { describe, expect, it } from 'vitest';
import {
  applyPoseCommands,
  computeJointPositions,
  createStandingPose,
} from '../../src/core';
import type { PoseCommand } from '../../src/contracts';

describe('applyPoseCommands', () => {
  it('applies all command variants deterministically', () => {
    const base = createStandingPose();
    const target = computeJointPositions(base).points.leftHand;
    const commands: PoseCommand[] = [
      { type: 'translateTorso', dx: 5, dy: -3 },
      { type: 'rotateTorso', deltaRadians: 0.1 },
      { type: 'rotateJoint', joint: 'neck', deltaRadians: 0.2 },
      { type: 'setJoint', joint: 'waist', radians: -0.2 },
      { type: 'moveEffector', effector: 'leftHand', target },
      { type: 'applyTemplate', templateId: 'running' },
    ];

    const first = applyPoseCommands(base, commands);
    const second = applyPoseCommands(base, commands);
    expect(first).toEqual(second);
    expect(first.ok).toBe(true);
    expect(base).toEqual(createStandingPose());
  });

  it('reports invalid runtime commands instead of throwing', () => {
    const result = applyPoseCommands(createStandingPose(), [
      { type: 'rotateTorso', deltaRadians: Number.NaN },
    ]);
    expect(result.ok).toBe(false);
  });

  it('reports an unreachable effector target as a constraint violation', () => {
    const result = applyPoseCommands(createStandingPose(), [
      {
        type: 'moveEffector',
        effector: 'rightHand',
        target: { x: 20_000, y: 20_000 },
      },
    ]);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.violations).toHaveLength(1);
  });
});
