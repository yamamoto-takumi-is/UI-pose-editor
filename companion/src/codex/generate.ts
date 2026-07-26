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
    readonly code: 'busy' | 'cli-failed' | 'missing-candidates' | 'timeout',
  ) {
    super(message);
    this.name = 'GenerationError';
  }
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
  ): Promise<PoseGenerationResponse> {
    if (this.#busy) {
      throw new GenerationError('Another generation is in progress.', 'busy');
    }
    this.#busy = true;
    this.store.create(request);
    const controller = new AbortController();
    const timer = setTimeout(
      () => controller.abort(),
      this.config.requestTimeoutMs,
    );
    try {
      const result = await this.runner.run(
        request.requestId,
        controller.signal,
      );
      if (controller.signal.aborted) {
        throw new GenerationError('Codex generation timed out.', 'timeout');
      }
      if (result.exitCode !== 0) {
        throw new GenerationError(
          `Codex CLI exited with code ${result.exitCode}.`,
          'cli-failed',
        );
      }
      const candidates = this.store.candidates(request.requestId);
      if (!candidates) {
        throw new GenerationError(
          'Codex completed without submitting pose candidates.',
          'missing-candidates',
        );
      }
      return {
        requestId: request.requestId,
        candidates,
        generatedAt: new Date().toISOString(),
      };
    } finally {
      clearTimeout(timer);
      this.store.delete(request.requestId);
      this.#busy = false;
    }
  }
}
