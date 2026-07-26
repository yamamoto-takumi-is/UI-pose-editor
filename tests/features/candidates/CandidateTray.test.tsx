import { fireEvent, render, screen } from '@testing-library/react';
import { CandidateTray } from '../../../src/features';
import { pose } from '../testPose';

test('candidates preview on focus, apply explicitly, and clear on close', () => {
  const preview = vi.fn();
  const apply = vi.fn();
  const dismiss = vi.fn();
  const candidate = {
    id: 'c1',
    source: 'sketch' as const,
    label: '候補',
    description: '説明',
    pose: pose(),
    changedParts: ['leftArm' as const],
    warnings: ['低信頼度'],
  };
  render(
    <CandidateTray
      candidates={[
        candidate,
        { ...candidate, id: 'c2', label: '左右交換候補' },
      ]}
      onPreview={preview}
      onApply={apply}
      onDismiss={dismiss}
    />,
  );
  expect(screen.getAllByRole('article')).toHaveLength(1);
  fireEvent.focus(screen.getByRole('article'));
  expect(preview).toHaveBeenCalledWith(candidate.pose, candidate.changedParts);
  fireEvent.click(screen.getByRole('button', { name: '適用' }));
  expect(apply).toHaveBeenCalledWith(candidate);
  fireEvent.click(
    screen.getByRole('button', { name: '閉じる（現状の人形姿勢）' }),
  );
  expect(preview).toHaveBeenLastCalledWith(null, []);
  expect(dismiss).toHaveBeenCalled();
});
