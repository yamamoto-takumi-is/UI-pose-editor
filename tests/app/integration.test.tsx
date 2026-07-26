import { fireEvent, render, screen } from '@testing-library/react';
import { App } from '../../src/app';

describe('integrated app flows', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        Response.json({
          connected: false,
          codexAvailable: false,
          message: 'Codex Companion未接続',
        }),
      ),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('does not start telemetry before consent and opens the optional tutorial', async () => {
    render(<App />);
    await screen.findByText('Codex Companion未接続');

    expect(screen.getByLabelText('操作ログの同意')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '記録しない' }));
    expect(screen.queryByLabelText('操作ログの同意')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'チュートリアル' }));
    expect(
      screen.getByRole('dialog', { name: '操作チュートリアル' }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'スキップ' }));
    expect(
      screen.queryByRole('dialog', { name: '操作チュートリアル' }),
    ).not.toBeInTheDocument();
  });

  it('saves the current pose to the separate saved gallery', async () => {
    render(<App />);
    await screen.findByText('Codex Companion未接続');
    fireEvent.click(screen.getByRole('button', { name: '履歴に保存' }));
    expect(screen.getByText('姿勢 1')).toBeInTheDocument();
  });
});
