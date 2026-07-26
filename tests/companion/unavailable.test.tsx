import { render, screen, waitFor } from '@testing-library/react';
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
  });
});
