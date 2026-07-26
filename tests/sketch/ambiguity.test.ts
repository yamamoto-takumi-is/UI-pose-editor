import { DeterministicSketchRecognizer } from '../../src/sketch';
import { basePose } from './fixtures/basePose';
import { ambiguousStrokes } from './fixtures/fullBody';

describe('ambiguous side assignment', () => {
  it('returns an explicit alternative without exceeding three candidates', () => {
    const result = new DeterministicSketchRecognizer().recognize(
      ambiguousStrokes,
      basePose,
    );

    expect(result.candidates.length).toBeGreaterThanOrEqual(2);
    expect(result.candidates.length).toBeLessThanOrEqual(3);
    expect(result.candidates[1]!.label).toContain('左右');
    expect(result.warnings).toContain('人物の左右の割り当てが曖昧です');
  });
});
