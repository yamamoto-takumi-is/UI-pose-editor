import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { CompanionClient } from '../../src/contracts';
import { LLMPanel } from '../../src/llm';
import { standingPoseFixture } from '../fixtures/standingPose';

describe('LLMPanel without Companion', () => {
  it('shows local startup guidance and keeps the panel stable', async () => {
    const client: CompanionClient = {
      health: async () => ({
        connected: false,
        codexAvailable: false,
        message: 'Codex Companion未接続',
      }),
      generateCandidates: vi.fn(),
    };

    render(
      <LLMPanel
        currentPose={standingPoseFixture}
        client={client}
        onCandidates={vi.fn()}
      />,
    );

    await waitFor(() =>
      expect(screen.getByText('Codex Companion未接続')).toBeInTheDocument(),
    );
    expect(screen.getByRole('button', { name: '候補を生成' })).toBeDisabled();
    expect(
      screen.getByText(/ほかの編集機能はそのまま使えます/),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/生成に時間がかかったり意図と異なったり/),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/稀にCodexからエラーが返ってくる可能性があります/),
    ).toBeInTheDocument();
    expect(
      screen.getByPlaceholderText('例：棒立ちの人のポーズ'),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', {
        name: '自然言語でポーズ候補を作る',
      }),
    ).not.toBeInTheDocument();

    const panel = screen.getByRole('region', {
      name: '自然言語でポーズ作成',
    });
    expect(panel.lastElementChild).toHaveAttribute('role', 'status');
  });

  it('does not call Companion when another candidate source is unresolved', async () => {
    const generateCandidates = vi.fn();
    const onBeforeGenerate = vi.fn(() => false);
    const client: CompanionClient = {
      health: async () => ({
        connected: true,
        codexAvailable: true,
        message: 'Codex Companion接続済み',
      }),
      generateCandidates,
    };

    render(
      <LLMPanel
        currentPose={standingPoseFixture}
        client={client}
        onBeforeGenerate={onBeforeGenerate}
        onCandidates={vi.fn()}
      />,
    );

    const button = await screen.findByRole('button', { name: '候補を生成' });
    fireEvent.change(screen.getByRole('textbox'), {
      target: { value: '走るポーズ' },
    });
    await waitFor(() => expect(button).toBeEnabled());
    fireEvent.click(button);

    expect(onBeforeGenerate).toHaveBeenCalledTimes(1);
    expect(generateCandidates).not.toHaveBeenCalled();
  });
});
