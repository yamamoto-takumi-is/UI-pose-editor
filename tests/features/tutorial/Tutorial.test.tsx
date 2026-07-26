import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { Tutorial } from '../../../src/features';

function rect(
  left: number,
  top: number,
  width: number,
  height: number,
): DOMRect {
  return {
    x: left,
    y: top,
    left,
    top,
    width,
    height,
    right: left + width,
    bottom: top + height,
    toJSON: () => ({}),
  };
}

test('tutorial is optional, blocks editing, and restores focus after Escape', () => {
  const blocked = vi.fn();

  function Harness() {
    const [open, setOpen] = useState(false);
    return (
      <>
        <button type="button" onClick={() => setOpen(true)}>
          チュートリアルを開く
        </button>
        <Tutorial
          open={open}
          reducedMotion
          onClose={() => setOpen(false)}
          onEditingBlockedChange={blocked}
        />
      </>
    );
  }

  render(<Harness />);
  const opener = screen.getByRole('button', { name: 'チュートリアルを開く' });
  opener.focus();
  fireEvent.click(opener);
  const dialog = screen.getByRole('dialog');
  expect(dialog.closest('.tutorial-layer')).toHaveAttribute(
    'data-reduced-motion',
    'true',
  );
  expect(dialog.closest('.tutorial-layer')).toHaveAttribute(
    'data-target-found',
    'false',
  );
  expect(
    screen.getByText(/現在の画面には表示されていません/),
  ).toBeInTheDocument();
  expect(blocked).toHaveBeenLastCalledWith(true);

  fireEvent.keyDown(dialog, { key: 'Escape' });

  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(blocked).toHaveBeenLastCalledWith(false);
  expect(opener).toHaveFocus();
});

test('uses real page targets for four stages and offers skip on every stage', () => {
  const close = vi.fn();
  render(
    <>
      {['editor', 'sketch', 'llm', 'save-export'].map((target, index) => (
        <div
          key={target}
          data-tutorial-target={target}
          ref={(element) => {
            if (element)
              element.getBoundingClientRect = () =>
                rect(40 + index * 10, 50, 320, 180);
          }}
        />
      ))}
      <Tutorial open onClose={close} />
    </>,
  );

  const layer = screen.getByRole('dialog').closest('.tutorial-layer');
  expect(layer).toHaveAttribute('data-target', 'editor');
  expect(layer).toHaveAttribute('data-target-found', 'true');
  expect(
    document.querySelector('[data-tutorial-spotlight]'),
  ).toBeInTheDocument();
  expect(document.querySelector('.tutorial-cursor')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'スキップ' })).toBeEnabled();

  for (const target of ['sketch', 'llm', 'save-export']) {
    fireEvent.click(screen.getByRole('button', { name: '次へ' }));
    expect(layer).toHaveAttribute('data-target', target);
    expect(screen.getByRole('button', { name: 'スキップ' })).toBeEnabled();
  }
  expect(screen.getByRole('button', { name: '完了' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'スキップ' }));
  expect(close).toHaveBeenCalledTimes(1);
});

test('traps focus within the tutorial controls', () => {
  render(<Tutorial open onClose={() => undefined} />);
  const back = screen.getByRole('button', { name: '戻る' });
  const skip = screen.getByRole('button', { name: 'スキップ' });

  skip.focus();
  fireEvent.keyDown(skip, { key: 'Tab' });
  expect(screen.getByRole('button', { name: '次へ' })).toHaveFocus();

  fireEvent.click(screen.getByRole('button', { name: '次へ' }));
  back.focus();
  fireEvent.keyDown(back, { key: 'Tab', shiftKey: true });
  expect(skip).toHaveFocus();
});

test('places steps one and two beside the highlight and keeps later steps vertical', () => {
  Object.defineProperty(window, 'innerWidth', {
    configurable: true,
    value: 1000,
  });
  Object.defineProperty(window, 'innerHeight', {
    configurable: true,
    value: 700,
  });
  render(
    <>
      {['editor', 'sketch', 'llm', 'save-export'].map((target) => (
        <div
          key={target}
          data-tutorial-target={target}
          ref={(element) => {
            if (element)
              element.getBoundingClientRect = () => rect(50, 80, 300, 180);
          }}
        />
      ))}
      <Tutorial open onClose={() => undefined} />
    </>,
  );
  const layer = screen.getByRole('dialog').closest('.tutorial-layer')!;
  const dialog = screen.getByRole('dialog');

  expect(layer).toHaveAttribute('data-dialog-placement', 'beside');
  expect(dialog).toHaveStyle({ left: '374px', top: '72px' });
  fireEvent.click(screen.getByRole('button', { name: '次へ' }));
  expect(layer).toHaveAttribute('data-dialog-placement', 'beside');
  expect(dialog).toHaveStyle({ left: '374px' });
  fireEvent.click(screen.getByRole('button', { name: '次へ' }));
  expect(layer).toHaveAttribute('data-dialog-placement', 'vertical');
  expect(dialog).toHaveStyle({ left: '42px', top: '284px' });
});

test('clamps a beside tutorial dialog inside the viewport', () => {
  Object.defineProperty(window, 'innerWidth', {
    configurable: true,
    value: 500,
  });
  Object.defineProperty(window, 'innerHeight', {
    configurable: true,
    value: 320,
  });
  render(
    <>
      <div
        data-tutorial-target="editor"
        ref={(element) => {
          if (element)
            element.getBoundingClientRect = () => rect(430, 280, 100, 100);
        }}
      />
      <Tutorial open onClose={() => undefined} />
    </>,
  );

  const dialog = screen.getByRole('dialog');
  const left = Number.parseFloat(dialog.style.left);
  const top = Number.parseFloat(dialog.style.top);
  expect(left).toBeGreaterThanOrEqual(16);
  expect(left + 360).toBeLessThanOrEqual(500 - 16);
  expect(top).toBeGreaterThanOrEqual(16);
  expect(top + 236).toBeLessThanOrEqual(320 - 16);
});
