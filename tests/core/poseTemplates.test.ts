import { describe, expect, it } from 'vitest';
import { POSE_TEMPLATES, getPoseTemplate, validatePose } from '../../src/core';

describe('pose templates', () => {
  it('provides four distinct valid, described poses', () => {
    const ids = ['standing', 'clark', 'running', 'shiko'] as const;
    expect(Object.keys(POSE_TEMPLATES).sort()).toEqual([...ids].sort());
    const serialized = new Set<string>();
    for (const id of ids) {
      const template = getPoseTemplate(id);
      expect(template.description.length).toBeGreaterThan(8);
      expect(validatePose(template.pose).ok).toBe(true);
      serialized.add(JSON.stringify(template.pose));
    }
    expect(serialized.size).toBe(ids.length);
  });

  it('returns defensive pose copies', () => {
    const first = getPoseTemplate('clark');
    first.pose.joints.neck = 0.5;
    expect(getPoseTemplate('clark').pose.joints.neck).not.toBe(0.5);
  });
});
