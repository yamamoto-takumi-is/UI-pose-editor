import type { CompanionConfig } from '../../companion/src/config';
import {
  GenerationError,
  PoseGenerator,
} from '../../companion/src/codex/generate';
import type { CodexRunner } from '../../companion/src/codex/runner';
import { PoseRequestStore } from '../../companion/src/store/requestStore';
import { standingPoseFixture } from '../fixtures/standingPose';

const config: CompanionConfig = {
  host: '127.0.0.1',
  port: 4317,
  allowedOrigins: new Set(),
  frontendDist: '',
  workspaceRoot: '',
  requestTimeoutMs: 20,
};
const request = {
  requestId: 'generate-1',
  prompt: '走っている形',
  currentPose: standingPoseFixture,
};

describe('Codex generation orchestration', () => {
  it('returns candidates submitted by a fake runner', async () => {
    const store = new PoseRequestStore();
    const runner: CodexRunner = {
      version: async () => 'fake',
      run: async (requestId) => {
        store.submit(requestId, [
          {
            id: `${requestId}:1`,
            source: 'llm',
            label: '候補',
            description: 'fake',
            pose: standingPoseFixture,
            changedParts: [],
            warnings: [],
          },
        ]);
        return { exitCode: 0, stderr: '' };
      },
    };

    const result = await new PoseGenerator(store, runner, config).generate(
      request,
    );
    expect(result.requestId).toBe(request.requestId);
    expect(result.candidates).toHaveLength(1);
  });

  it.each([
    ['missing-candidates', { exitCode: 0, stderr: '' }],
    ['cli-failed', { exitCode: 7, stderr: 'redacted by caller' }],
  ] as const)('returns a typed %s failure', async (code, result) => {
    const runner: CodexRunner = {
      version: async () => 'fake',
      run: async () => result,
    };
    const generator = new PoseGenerator(new PoseRequestStore(), runner, config);
    await expect(generator.generate(request)).rejects.toEqual(
      expect.objectContaining<Partial<GenerationError>>({ code }),
    );
  });

  it('aborts a runner and returns a typed timeout', async () => {
    const runner: CodexRunner = {
      version: async () => 'fake',
      run: async (_requestId, signal) =>
        new Promise((resolve) => {
          signal.addEventListener(
            'abort',
            () => resolve({ exitCode: -1, stderr: '' }),
            { once: true },
          );
        }),
    };
    const generator = new PoseGenerator(new PoseRequestStore(), runner, config);
    await expect(generator.generate(request)).rejects.toMatchObject({
      code: 'timeout',
    });
  });
});
