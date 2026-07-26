import { describe, expect, it } from 'vitest';
import { createStandingPose, validatePose } from '../../src/core';

describe('validatePose', () => {
  it('accepts and defensively copies a complete 13-scalar pose', () => {
    const input = createStandingPose();
    const result = validatePose(input);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(Object.keys(result.pose.joints)).toHaveLength(10);
      expect(Object.keys(result.pose.torso)).toHaveLength(3);
      expect(result.pose).not.toBe(input);
      expect(result.pose.joints).not.toBe(input.joints);
    }
  });

  it.each([
    null,
    {},
    { ...createStandingPose(), version: 2 },
    {
      ...createStandingPose(),
      torso: { ...createStandingPose().torso, x: Number.NaN },
    },
    {
      ...createStandingPose(),
      joints: { ...createStandingPose().joints, leftKnee: Infinity },
    },
    {
      ...createStandingPose(),
      bendHints: { ...createStandingPose().bendHints, leftArm: 0 },
    },
  ])('rejects malformed input without throwing', (input) => {
    expect(validatePose(input).ok).toBe(false);
  });
});
