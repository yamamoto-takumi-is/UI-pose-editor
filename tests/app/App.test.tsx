import { render, screen } from '@testing-library/react';
import { App } from '../../src/app';

describe('App', () => {
  beforeEach(() => {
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

  it('renders the integrated editor inputs and local telemetry consent', async () => {
    render(<App />);
    await screen.findByText('Codex Companion未接続');

    expect(
      screen.getByRole('heading', { level: 1, name: 'Pose Canvas' }),
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText('キャラクターのポーズ編集'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: '全身スケッチ' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', {
        name: '自然言語でポーズ候補を作る',
      }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('操作ログの同意')).toBeInTheDocument();
  });
});
