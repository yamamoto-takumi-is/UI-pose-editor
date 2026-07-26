import { fireEvent, render, screen } from '@testing-library/react';
import { FinishFlow, Toolbar } from '../../../src/features';

function toolbarProps() {
  return {
    canUndo: false,
    canRedo: false,
    zoom: 1,
    onUndo: vi.fn(),
    onRedo: vi.fn(),
    onReset: vi.fn(),
    onZoomChange: vi.fn(),
    onExport: vi.fn(),
    onTutorial: vi.fn(),
    onViewRecords: vi.fn(),
    onFinish: vi.fn(),
  };
}

test('places the records action directly beside finish', () => {
  const props = toolbarProps();
  render(<Toolbar {...props} />);
  const records = screen.getByRole('button', { name: '記録を見る' });
  const finish = screen.getByRole('button', { name: '終了' });

  expect(records.nextElementSibling).toBe(finish);
  fireEvent.click(records);
  expect(props.onViewRecords).toHaveBeenCalledTimes(1);
});

test('requires confirmation and then shows the terminal dark screen', () => {
  const cancel = vi.fn();
  const confirm = vi.fn();
  const { rerender } = render(
    <FinishFlow open={false} onCancel={cancel} onConfirm={confirm} />,
  );
  rerender(<FinishFlow open onCancel={cancel} onConfirm={confirm} />);

  expect(
    screen.getByRole('heading', { name: 'セッションを終了しますか？' }),
  ).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: '終了する' }));

  expect(confirm).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.getByText('タブを閉じてください')).toBeInTheDocument();
  expect(screen.getByRole('status')).toHaveClass('finishedScreen');
});

test('can cancel the finish confirmation', () => {
  const cancel = vi.fn();
  render(<FinishFlow open onCancel={cancel} onConfirm={() => undefined} />);

  fireEvent.click(screen.getByRole('button', { name: 'キャンセル' }));
  expect(cancel).toHaveBeenCalledTimes(1);
});
