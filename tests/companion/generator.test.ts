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
      run: async (generationRequest) => {
        store.submit(generationRequest.requestId, [
          {
            id: `${generationRequest.requestId}:1`,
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
      expect.objectContaining<Partial<GenerationError>>({
        code,
        diagnostics: expect.objectContaining({
          requestId: request.requestId,
          exitCode: result.exitCode,
          candidatesSubmitted: false,
          elapsedMs: expect.any(Number),
        }),
      }),
    );
  });

  it('redacts sensitive stderr before exposing diagnostics', async () => {
    const runner: CodexRunner = {
      version: async () => 'fake',
      run: async () => ({
        exitCode: 9,
        stderr:
          'Bearer super-secret\nuser@example.com\nhttps://x.invalid/?token=abc',
      }),
    };
    const pending = new PoseGenerator(
      new PoseRequestStore(),
      runner,
      config,
    ).generate(request);
    await expect(pending).rejects.toMatchObject({
      diagnostics: {
        stderrExcerpt: expect.not.stringContaining('super-secret'),
      },
    });
    await expect(pending).rejects.toMatchObject({
      diagnostics: {
        stderrExcerpt: expect.not.stringContaining('user@example.com'),
      },
    });
  });

  it('aborts a runner and returns a typed timeout', async () => {
    const runner: CodexRunner = {
      version: async () => 'fake',
      run: async (_request, signal) =>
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

  it('cancels the runner, rejects duplicates while active, and releases the slot', async () => {
    const runner: CodexRunner = {
      version: async () => 'fake',
      run: async (_request, signal) =>
        new Promise((resolve) => {
          signal.addEventListener(
            'abort',
            () => resolve({ exitCode: -1, stderr: '' }),
            { once: true },
          );
        }),
    };
    const generator = new PoseGenerator(new PoseRequestStore(), runner, {
      ...config,
      requestTimeoutMs: 20,
    });
    const controller = new AbortController();
    const first = generator.generate(request, controller.signal);
    await expect(
      generator.generate({ ...request, requestId: 'generate-2' }),
    ).rejects.toMatchObject({ code: 'busy' });
    controller.abort();
    await expect(first).rejects.toMatchObject({ code: 'cancelled' });
    await expect(
      generator.generate({ ...request, requestId: 'generate-3' }),
    ).rejects.toMatchObject({ code: 'timeout' });
  });

  it('does not start work for an already-cancelled request', async () => {
    const runner: CodexRunner = {
      version: async () => 'fake',
      run: async (_request, signal) => ({
        exitCode: signal.aborted ? -1 : 0,
        stderr: '',
      }),
    };
    const controller = new AbortController();
    controller.abort();
    await expect(
      new PoseGenerator(new PoseRequestStore(), runner, config).generate(
        request,
        controller.signal,
      ),
    ).rejects.toMatchObject({ code: 'cancelled' });
  });
});
