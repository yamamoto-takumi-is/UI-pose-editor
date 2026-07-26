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

  it('renders four textured arm surfaces on the pale preview background', async () => {
    const { container } = render(<App />);
    await screen.findByText('Codex Companion未接続');

    const preview = container.querySelector('[data-export-pose="primary"]');
    const arms = preview?.querySelectorAll('[data-preview-arm]');
    expect(arms).toHaveLength(4);
    arms?.forEach((arm) => {
      expect(arm.tagName.toLowerCase()).toBe('path');
      expect(arm).toHaveAttribute('fill', 'url(#paper-pattern)');
    });
    expect(preview?.querySelector('[data-preview-background]')).toHaveAttribute(
      'fill',
      '#eef1ed',
    );
  });

  it('keeps the selected texture and arm surfaces in saved thumbnails', async () => {
    const { container } = render(<App />);
    await screen.findByText('Codex Companion未接続');

    fireEvent.click(screen.getByRole('radio', { name: 'ストライプ' }));
    const previewArms = container.querySelectorAll(
      '[data-export-pose="primary"] [data-preview-arm]',
    );
    previewArms.forEach((arm) =>
      expect(arm).toHaveAttribute('fill', 'url(#stripes-pattern)'),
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
    expect(savedSvg.querySelectorAll('[data-preview-arm]')).toHaveLength(4);
    savedSvg.querySelectorAll('[data-preview-arm]').forEach((arm) => {
      expect(arm.getAttribute('fill')).toBe('url(#stripes-pattern)');
    });
    expect(
      savedSvg.querySelector('[data-preview-background]')?.getAttribute('fill'),
    ).toBe('#eef1ed');
  });
});
