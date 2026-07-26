import { DeterministicSketchRecognizer } from '../../src/sketch';
import { validatePose } from '../../src/core';
import { basePose } from './fixtures/basePose';
import {
  continuousStroke,
  fullBodyStrokes,
  headlessStrokes,
  missingArmStrokes,
} from './fixtures/fullBody';

const recognizer = new DeterministicSketchRecognizer();

describe('deterministic full-body recognition', () => {
  it('recognizes a head, torso and four limbs with labeled overlays', () => {
    const result = recognizer.recognize(fullBodyStrokes, basePose);

    expect(result.candidates).toHaveLength(1);
    expect(result.candidates[0]!.changedParts).toEqual(
      expect.arrayContaining([
        'torso',
        'leftArm',
        'rightArm',
        'leftLeg',
        'rightLeg',
      ]),
    );
    expect(result.overlay.map((item) => item.label)).toEqual(
      expect.arrayContaining([
        '頭',
        '胴体',
        '人物の左腕',
        '人物の右腕',
        '人物の左脚',
        '人物の右脚',
      ]),
    );
  });

  it('is insensitive to stroke order and returns finite bounded poses', () => {
    const forward = recognizer.recognize(fullBodyStrokes, basePose);
    const reverse = recognizer.recognize(
      [...fullBodyStrokes].reverse(),
      basePose,
    );

    expect(reverse.candidates[0]!.pose).toEqual(forward.candidates[0]!.pose);
    for (const candidate of forward.candidates) {
      expect(validatePose(candidate.pose).ok).toBe(true);
      expect(Object.values(candidate.pose.joints).every(Number.isFinite)).toBe(
        true,
      );
      expect(Number.isFinite(candidate.pose.torso.rotation)).toBe(true);
    }
  });

  it('warns and preserves only missing body parts from the base pose', () => {
    const headless = recognizer.recognize(headlessStrokes, basePose);
    const missingArm = recognizer.recognize(missingArmStrokes, basePose);

    expect(headless.candidates.length).toBeGreaterThan(0);
    expect(headless.warnings).toContain('頭を認識できませんでした');
    expect(
      missingArm.warnings.some((warning) => warning.includes('腕が不足')),
    ).toBe(true);
    expect(missingArm.candidates[0]!.pose.joints.leftShoulder).toBe(
      basePose.joints.leftShoulder,
    );
  });

  it('handles a continuous line and ignores extremely short noise', () => {
    const result = recognizer.recognize(
      [
        ...continuousStroke,
        {
          id: 'noise',
          points: [
            { x: 1, y: 1 },
            { x: 2, y: 1 },
          ],
          startedAt: 0,
          endedAt: 1,
        },
      ],
      basePose,
    );

    expect(result.warnings).toContain('短すぎる線をノイズとして無視しました');
    expect(result.candidates.length).toBeLessThanOrEqual(3);
  });
});
