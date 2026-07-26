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
    warnings: ['低信頼度', '胴体との接続を補正しました'],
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
  expect(screen.getAllByRole('alert')).toHaveLength(2);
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

test('shows three natural-language candidates in one horizontal tray', () => {
  const candidate = {
    id: 'llm-1',
    source: 'llm' as const,
    label: '標準ランニング',
    description: '人物の右腕と左脚を対にした候補です。',
    pose: pose(),
    changedParts: ['wholeBody' as const],
    warnings: [],
  };
  render(
    <CandidateTray
      candidates={[
        candidate,
        { ...candidate, id: 'llm-2', label: '前傾ランニング' },
        { ...candidate, id: 'llm-3', label: '腕振りランニング' },
      ]}
      onPreview={vi.fn()}
      onApply={vi.fn()}
      onDismiss={vi.fn()}
    />,
  );

  expect(screen.getAllByRole('article')).toHaveLength(3);
  expect(screen.getByRole('region', { name: '姿勢候補' })).toHaveAttribute(
    'data-candidate-layout',
    'horizontal',
  );
});
