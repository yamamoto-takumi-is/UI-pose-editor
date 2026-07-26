import { fireEvent, render, screen } from '@testing-library/react';
import { Tutorial } from '../../../src/features';

test('tutorial is optional, blocks editing, advances, and skips', () => {
  const close = vi.fn();
  const blocked = vi.fn();
  const { rerender } = render(
    <Tutorial open={false} onClose={close} onEditingBlockedChange={blocked} />,
  );
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  rerender(
    <Tutorial
      open
      reducedMotion
      onClose={close}
      onEditingBlockedChange={blocked}
    />,
  );
  expect(screen.getByRole('dialog')).toHaveAttribute(
    'data-reduced-motion',
    'true',
  );
  expect(blocked).toHaveBeenLastCalledWith(true);
  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Enter' });
  expect(screen.getByText('全身を描く')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'スキップ' }));
  expect(close).toHaveBeenCalled();
});
