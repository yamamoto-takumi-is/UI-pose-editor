import type {
  PoseGenerationRequest,
  PoseGenerationResponse,
} from '../../../src/contracts/index.js';
import type { CompanionConfig } from '../config.js';
import type { CodexRunner } from './runner.js';
import type { PoseRequestStore } from '../store/requestStore.js';

export class GenerationError extends Error {
  constructor(
    message: string,
    readonly code:
      'busy' | 'cancelled' | 'cli-failed' | 'missing-candidates' | 'timeout',
    readonly diagnostics?: GenerationDiagnostics,
  ) {
    super(message);
    this.name = 'GenerationError';
  }
}

export interface GenerationDiagnostics {
  requestId: string;
  elapsedMs: number;
  exitCode: number | null;
  candidatesSubmitted: boolean;
  stderrExcerpt?: string;
}

const ANSI_COLOR_SEQUENCE = new RegExp(
  `${String.fromCharCode(27)}\\[[0-9;]*m`,
  'g',
);

function safeStderrExcerpt(stderr: string): string | undefined {
  const sanitized = stderr
    .replace(ANSI_COLOR_SEQUENCE, '')
    .replace(/Bearer\s+\S+/gi, 'Bearer [redacted]')
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[email]')
    .replace(/([?&](?:token|key|secret|code)=)[^&\s]+/gi, '$1[redacted]')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(-8)
    .join('\n')
    .slice(-1200);
  return sanitized || undefined;
}

export class PoseGenerator {
  #busy = false;

  constructor(
    private readonly store: PoseRequestStore,
    private readonly runner: CodexRunner,
    private readonly config: CompanionConfig,
  ) {}

  async generate(
    request: PoseGenerationRequest,
    signal?: AbortSignal,
  ): Promise<PoseGenerationResponse> {
    if (this.#busy) {
      throw new GenerationError('Another generation is in progress.', 'busy');
    }
    this.#busy = true;
    const startedAt = Date.now();
    this.store.create(request);
    const controller = new AbortController();
    const cancel = () => controller.abort(signal?.reason);
    signal?.addEventListener('abort', cancel, { once: true });
    if (signal?.aborted) cancel();
    const timer = setTimeout(
      () => controller.abort(),
      this.config.requestTimeoutMs,
    );
    try {
      let result;
      try {
        result = await this.runner.run(request, controller.signal);
      } catch (error) {
        const stderrExcerpt = safeStderrExcerpt(
          error instanceof Error ? error.message : String(error),
        );
        throw new GenerationError(
          'Codex CLI could not be started.',
          'cli-failed',
          {
            requestId: request.requestId,
            elapsedMs: Date.now() - startedAt,
            exitCode: null,
            candidatesSubmitted: false,
            ...(stderrExcerpt ? { stderrExcerpt } : {}),
          },
        );
      }
      const diagnostics = (): GenerationDiagnostics => ({
        requestId: request.requestId,
        elapsedMs: Date.now() - startedAt,
        exitCode: result.exitCode,
        candidatesSubmitted: Boolean(
          this.store.candidates(request.requestId)?.length,
        ),
        ...(safeStderrExcerpt(result.stderr)
          ? { stderrExcerpt: safeStderrExcerpt(result.stderr) }
          : {}),
      });
      if (controller.signal.aborted) {
        if (signal?.aborted) {
          throw new GenerationError(
            'Codex generation was cancelled.',
            'cancelled',
            diagnostics(),
          );
        }
        throw new GenerationError(
          'Codex generation timed out.',
          'timeout',
          diagnostics(),
        );
      }
      if (result.exitCode !== 0) {
        throw new GenerationError(
          `Codex CLI exited with code ${result.exitCode}.`,
          'cli-failed',
          diagnostics(),
        );
      }
      const candidates = this.store.candidates(request.requestId);
      if (!candidates) {
        throw new GenerationError(
          'Codex completed without submitting pose candidates.',
          'missing-candidates',
          diagnostics(),
        );
      }
      return {
        requestId: request.requestId,
        candidates,
        generatedAt: new Date().toISOString(),
      };
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', cancel);
      this.store.delete(request.requestId);
      this.#busy = false;
    }
  }
}
