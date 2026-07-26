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

    expect(
      screen.getByRole('dialog', { name: '操作ログの同意' }),
    ).toBeInTheDocument();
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

  it('guards record viewing until consent is granted', async () => {
    render(<App />);
    await screen.findByText('Codex Companion未接続');

    fireEvent.click(screen.getByRole('button', { name: '記録を見る' }));
    expect(
      screen.getByText('画面最下部の確認ボタンで同意してください'),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '閉じる' }));

    fireEvent.click(screen.getByRole('button', { name: '同意する' }));
    fireEvent.click(screen.getByRole('button', { name: '記録を見る' }));
    expect(
      screen.getByRole('heading', { name: 'セッション概要' }),
    ).toBeInTheDocument();
    expect(screen.getByText('1件')).toBeInTheDocument();
  });

  it('confirms before ending and then leaves a terminal close-tab screen', async () => {
    render(<App />);
    await screen.findByText('Codex Companion未接続');

    fireEvent.click(screen.getByRole('button', { name: 'アプリを終了' }));
    expect(
      screen.getByRole('dialog', { name: 'セッションを終了しますか？' }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'キャンセル' }));
    expect(
      screen.queryByRole('dialog', { name: 'セッションを終了しますか？' }),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'アプリを終了' }));
    fireEvent.click(screen.getByRole('button', { name: '終了する' }));
    expect(screen.getByText('セッションを終了しました')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'タブを閉じてください' }),
    ).toBeInTheDocument();
  });

  it('saves the current pose to the separate saved gallery', async () => {
    render(<App />);
    await screen.findByText('Codex Companion未接続');
    fireEvent.click(screen.getByRole('button', { name: '履歴に保存' }));
    expect(screen.getByText('姿勢 1')).toBeInTheDocument();
  });

  it('renders continuous textured limbs and a thick neck on the pale preview background', async () => {
    const { container } = render(<App />);
    await screen.findByText('Codex Companion未接続');

    const preview = container.querySelector('[data-export-pose="primary"]');
    const arms = preview?.querySelectorAll('[data-preview-arm]');
    expect(arms).toHaveLength(2);
    arms?.forEach((arm) => {
      expect(arm.tagName.toLowerCase()).toBe('polyline');
      expect(arm).toHaveAttribute('stroke', 'url(#paper-pattern)');
    });
    expect(preview?.querySelectorAll('[data-preview-leg]')).toHaveLength(2);
    expect(preview?.querySelector('[data-preview-neck]')).toHaveAttribute(
      'stroke-width',
      '44',
    );
    expect(preview?.querySelector('[data-preview-background]')).toHaveAttribute(
      'fill',
      '#eef1ed',
    );

    const torso = preview?.querySelector('[data-preview-torso]');
    expect(torso).not.toBeNull();
    [
      ...Array.from(arms ?? []),
      ...Array.from(preview?.querySelectorAll('[data-preview-leg]') ?? []),
      preview?.querySelector('[data-preview-neck]'),
    ].forEach((part) => {
      expect(part).not.toBeNull();
      expect(
        (part as Node).compareDocumentPosition(torso as Node) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    });
  });

  it('keeps the selected texture and arm surfaces in saved thumbnails', async () => {
    const { container } = render(<App />);
    await screen.findByText('Codex Companion未接続');

    fireEvent.click(screen.getByRole('radio', { name: 'ストライプ' }));
    const previewArms = container.querySelectorAll(
      '[data-export-pose="primary"] [data-preview-arm]',
    );
    previewArms.forEach((arm) =>
      expect(arm).toHaveAttribute('stroke', 'url(#stripes-pattern)'),
    );

    fireEvent.click(screen.getByRole('button', { name: '履歴に保存' }));
    const thumbnail = screen.getByRole('listitem').querySelector('img');
    expect(thumbnail).not.toBeNull();
    const savedMarkup = decodeURIComponent(
      thumbnail?.getAttribute('src')?.split(',')[1] ?? '',
    );
    const savedSvg = new DOMParser().parseFromString(
      savedMarkup,
      'image/svg+xml',
    );
    expect(savedSvg.querySelectorAll('[data-preview-arm]')).toHaveLength(2);
    savedSvg.querySelectorAll('[data-preview-arm]').forEach((arm) => {
      expect(arm.getAttribute('stroke')).toBe('url(#stripes-pattern)');
    });
    expect(
      savedSvg.querySelector('[data-preview-background]')?.getAttribute('fill'),
    ).toBe('#eef1ed');
    const savedTorso = savedSvg.querySelector('[data-preview-torso]');
    [
      ...savedSvg.querySelectorAll('[data-preview-arm]'),
      ...savedSvg.querySelectorAll('[data-preview-leg]'),
      savedSvg.querySelector('[data-preview-neck]'),
    ].forEach((part) => {
      expect(part).not.toBeNull();
      expect(
        (part as Node).compareDocumentPosition(savedTorso as Node) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    });
  });
});
