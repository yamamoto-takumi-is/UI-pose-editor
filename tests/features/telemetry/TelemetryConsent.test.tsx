import { fireEvent, render, screen } from '@testing-library/react';
import { TelemetryConsent } from '../../../src/features';

test('starts with natural-language recording selected and submits consent', () => {
  const decision = vi.fn();
  render(<TelemetryConsent onDecision={decision} />);

  expect(
    screen.getByText(
      '匿名の操作記録を記録してもよろしいでしょうか？外部には送信せず、この端末だけに保存します。',
    ),
  ).toBeInTheDocument();
  expect(
    screen.getByRole('checkbox', {
      name: '自然言語の入力本文も記録する',
    }),
  ).toBeChecked();

  fireEvent.click(screen.getByRole('button', { name: '同意する' }));
  expect(decision).toHaveBeenCalledWith(true, true);
});

test('can opt out without recording natural-language text', () => {
  const decision = vi.fn();
  render(<TelemetryConsent onDecision={decision} />);

  fireEvent.click(screen.getByRole('button', { name: '記録しない' }));
  expect(decision).toHaveBeenCalledWith(false, false);
});
