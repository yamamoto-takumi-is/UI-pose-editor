import { fireEvent, render, screen } from '@testing-library/react';
import {
  EditorToolbar,
  FinishFlow,
  GlobalToolbar,
  Toolbar,
} from '../../../src/features';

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

test('keeps the legacy toolbar compatible without image export actions', () => {
  const props = toolbarProps();
  render(<Toolbar {...props} />);
  const records = screen.getByRole('button', { name: '記録を見る' });
  const finish = screen.getByRole('button', { name: 'アプリを終了' });

  expect(records.nextElementSibling).toBe(finish);
  fireEvent.click(records);
  expect(props.onViewRecords).toHaveBeenCalledTimes(1);
  expect(
    screen.queryByRole('button', { name: 'PNG保存' }),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole('button', { name: 'JPEG保存' }),
  ).not.toBeInTheDocument();
});

test('global toolbar exposes only the three app-wide actions in order', () => {
  const tutorial = vi.fn();
  const records = vi.fn();
  const finish = vi.fn();
  render(
    <GlobalToolbar
      onTutorial={tutorial}
      onViewRecords={records}
      onFinish={finish}
    />,
  );

  expect(
    screen
      .getByRole('toolbar', { name: 'アプリ全体の操作' })
      .querySelectorAll('button'),
  ).toHaveLength(3);
  expect(
    screen.getAllByRole('button').map((button) => button.textContent),
  ).toEqual(['チュートリアル', '記録を見る', 'アプリを終了']);
  fireEvent.click(screen.getByRole('button', { name: 'チュートリアル' }));
  fireEvent.click(screen.getByRole('button', { name: '記録を見る' }));
  fireEvent.click(screen.getByRole('button', { name: 'アプリを終了' }));
  expect(tutorial).toHaveBeenCalledTimes(1);
  expect(records).toHaveBeenCalledTimes(1);
  expect(finish).toHaveBeenCalledTimes(1);
});

test('editor toolbar controls history, reset, and clamped doll zoom', () => {
  const props = toolbarProps();
  const { rerender } = render(<EditorToolbar {...props} />);

  expect(screen.getByRole('button', { name: 'Undo' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Redo' })).toBeDisabled();
  expect(screen.getByText('100%')).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: '姿勢をリセット' }));
  fireEvent.click(screen.getByRole('button', { name: '縮小' }));
  fireEvent.click(screen.getByRole('button', { name: '拡大' }));
  expect(
    screen.queryByRole('button', { name: '全体表示' }),
  ).not.toBeInTheDocument();

  expect(props.onReset).toHaveBeenCalledTimes(1);
  expect(props.onZoomChange).toHaveBeenNthCalledWith(1, 0.9);
  expect(props.onZoomChange).toHaveBeenNthCalledWith(2, 1.1);

  rerender(<EditorToolbar {...props} zoom={2} />);
  expect(screen.getByRole('button', { name: '拡大' })).toBeDisabled();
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
