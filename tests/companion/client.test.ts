import {
  createCompanionClient,
  CompanionClientError,
  DEFAULT_COMPANION_TIMEOUT_MS,
  DEFAULT_COMPANION_URL,
  resolveDefaultCompanionUrl,
} from '../../src/llm';
import { standingPoseFixture } from '../fixtures/standingPose';

const request = {
  requestId: 'request-1',
  prompt: '右腕を上げて',
  currentPose: standingPoseFixture,
};

describe('browser Companion client', () => {
  it.each([
    ['https://pose-test.ngrok.app/editor', 'https://pose-test.ngrok.app'],
    ['http://127.0.0.1:4317/', 'http://127.0.0.1:4317'],
    ['http://localhost:4317/', 'http://localhost:4317'],
  ])(
    'uses the page origin for HTTPS or Companion-hosted pages',
    (url, expected) => {
      expect(resolveDefaultCompanionUrl(new URL(url))).toBe(expected);
    },
  );

  it.each([
    'http://127.0.0.1:5173/',
    'http://localhost:5173/',
    'http://example.test/',
  ])('keeps the local Companion default for an HTTP dev/static page', (url) => {
    expect(resolveDefaultCompanionUrl(new URL(url))).toBe(
      DEFAULT_COMPANION_URL,
    );
  });

  it('prefers an explicit base URL over the page origin', async () => {
    const fetcher = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          connected: true,
          codexAvailable: true,
          message: 'ready',
        }),
        { status: 200 },
      ),
    );
    const client = createCompanionClient({
      baseUrl: 'https://explicit.example/',
      fetch: fetcher,
    });

    await client.health();

    expect(fetcher).toHaveBeenCalledWith(
      'https://explicit.example/health',
      expect.any(Object),
    );
  });

  it('uses the same 300 second diagnostic budget as Companion', () => {
    expect(DEFAULT_COMPANION_TIMEOUT_MS).toBe(300_000);
  });
  it('treats an unavailable Companion as a disconnected health state', async () => {
    const client = createCompanionClient({
      fetch: vi.fn().mockRejectedValue(new TypeError('connection refused')),
    });

    await expect(client.health()).resolves.toMatchObject({
      connected: false,
      codexAvailable: false,
    });
  });

  it('validates the requestId and candidate response', async () => {
    const client = createCompanionClient({
      fetch: vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            requestId: 'different-request',
            candidates: [],
            generatedAt: new Date().toISOString(),
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        ),
      ),
    });

    await expect(client.generateCandidates(request)).rejects.toMatchObject({
      code: 'invalid-response',
    });
  });

  it('surfaces safe Companion diagnostics for an HTTP failure', async () => {
    const client = createCompanionClient({
      fetch: vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            error: 'Codex CLI exited with code 7.',
            code: 'cli-failed',
            diagnostics: {
              requestId: request.requestId,
              elapsedMs: 12_345,
              exitCode: 7,
              candidatesSubmitted: false,
              stderrExcerpt: 'safe excerpt',
            },
          }),
          { status: 502, headers: { 'content-type': 'application/json' } },
        ),
      ),
    });

    await expect(client.generateCandidates(request)).rejects.toMatchObject({
      code: 'http',
      status: 502,
      message: expect.stringMatching(
        /cli-failed.*12\.3秒.*終了コード 7.*候補提出なし.*safe excerpt/s,
      ),
    });
  });

  it('supports caller cancellation', async () => {
    const client = createCompanionClient({
      fetch: vi.fn((_url, init) => {
        return new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () =>
            reject(new DOMException('Aborted', 'AbortError')),
          );
        });
      }) as typeof fetch,
    });
    const controller = new AbortController();
    const pending = client.generateCandidates(request, controller.signal);
    controller.abort();

    await expect(pending).rejects.toEqual(
      expect.objectContaining<Partial<CompanionClientError>>({
        code: 'aborted',
      }),
    );
  });

  it('times out without leaving the fetch active', async () => {
    vi.useFakeTimers();
    const client = createCompanionClient({
      timeoutMs: 10,
      fetch: vi.fn((_url, init) => {
        return new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () =>
            reject(new DOMException('Aborted', 'AbortError')),
          );
        });
      }) as typeof fetch,
    });
    const pending = client.generateCandidates(request);
    const assertion = expect(pending).rejects.toMatchObject({
      code: 'timeout',
    });
    await vi.advanceTimersByTimeAsync(10);
    await assertion;
    vi.useRealTimers();
  });
});
