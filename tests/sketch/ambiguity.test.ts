import { DeterministicSketchRecognizer } from '../../src/sketch';
import { basePose } from './fixtures/basePose';
import { ambiguousStrokes } from './fixtures/fullBody';

describe('ambiguous side assignment', () => {
  it('keeps the drawing-as-is candidate and reports ambiguity', () => {
    const result = new DeterministicSketchRecognizer().recognize(
      ambiguousStrokes,
      basePose,
    );

    expect(result.candidates).toHaveLength(1);
    expect(result.candidates[0]!.label).toBe('認識候補');
    expect(result.warnings).toContain('人物の左右の割り当てが曖昧です');
  });
});
