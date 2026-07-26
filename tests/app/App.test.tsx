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
    const { container } = render(<App />);
    await screen.findByText('Codex Companion未接続');

    expect(
      screen.getByRole('heading', { level: 1, name: 'Pose Canvas' }),
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText('キャラクターのポーズ編集'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: '全身スケッチでポーズ作成' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', {
        name: '自然言語でポーズ作成',
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('dialog', { name: '操作ログの同意' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('checkbox', {
        name: '自然言語の入力本文も記録する',
      }),
    ).toBeChecked();

    const globalToolbar = screen.getByRole('toolbar', {
      name: 'アプリ全体の操作',
    });
    expect(globalToolbar.querySelectorAll('button')).toHaveLength(3);
    expect(globalToolbar).toHaveTextContent('チュートリアル');
    expect(globalToolbar).toHaveTextContent('記録を見る');
    expect(globalToolbar).toHaveTextContent('アプリを終了');
    expect(
      screen.getByRole('toolbar', { name: '人形の微調整' }),
    ).toHaveTextContent('Undo');
    expect(
      screen.queryByRole('button', { name: '全体表示' }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'PNG保存' }).closest('.preview-card'),
    ).not.toBeNull();
    expect(screen.queryByText('JPEG保存')).not.toBeInTheDocument();
    expect(screen.queryByText('編集可能')).not.toBeInTheDocument();
    expect(screen.queryByText('順序は自由')).not.toBeInTheDocument();
    expect(
      screen.queryByText('HUMAN-IN-THE-LOOP POSE TOOL'),
    ).not.toBeInTheDocument();
    expect(container).not.toHaveTextContent('Tabで部位を選択');
  });
});
