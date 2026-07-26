import type {
  PoseCandidate,
  PoseGenerationRequest,
} from '../../../src/contracts/index.js';

interface RequestEntry {
  readonly request: PoseGenerationRequest;
  candidates?: readonly PoseCandidate[];
}

export class PoseRequestStore {
  readonly #entries = new Map<string, RequestEntry>();

  create(request: PoseGenerationRequest): void {
    if (this.#entries.has(request.requestId)) {
      throw new Error(`Duplicate requestId: ${request.requestId}`);
    }
    this.#entries.set(request.requestId, { request });
  }

  get(requestId: string): PoseGenerationRequest | undefined {
    return this.#entries.get(requestId)?.request;
  }

  submit(requestId: string, candidates: readonly PoseCandidate[]): void {
    const entry = this.#entries.get(requestId);
    if (!entry) throw new Error(`Unknown requestId: ${requestId}`);
    if (entry.candidates) throw new Error('Candidates were already submitted.');
    entry.candidates = candidates;
  }

  candidates(requestId: string): readonly PoseCandidate[] | undefined {
    return this.#entries.get(requestId)?.candidates;
  }

  delete(requestId: string): void {
    this.#entries.delete(requestId);
  }
}
