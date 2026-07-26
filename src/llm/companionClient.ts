import type {
  CompanionClient,
  CompanionHealth,
  PoseGenerationRequest,
  PoseGenerationResponse,
} from '../contracts';
import {
  MAX_PROMPT_LENGTH,
  isPoseState,
  validateGenerationResponse,
  validateHealth,
} from './validation';

export const DEFAULT_COMPANION_URL = 'http://127.0.0.1:4317';
export const DEFAULT_COMPANION_TIMEOUT_MS = 300_000;

type BrowserLocation = Pick<
  Location,
  'hostname' | 'origin' | 'port' | 'protocol'
>;

export function resolveDefaultCompanionUrl(
  location: BrowserLocation | undefined = globalThis.location,
): string {
  if (!location) return DEFAULT_COMPANION_URL;
  const isHttps = location.protocol === 'https:';
  const isLocalCompanion =
    location.port === '4317' &&
    (location.hostname === '127.0.0.1' ||
      location.hostname === 'localhost' ||
      location.hostname === '[::1]');
  return isHttps || isLocalCompanion ? location.origin : DEFAULT_COMPANION_URL;
}

export class CompanionClientError extends Error {
  constructor(
    message: string,
    readonly code:
      | 'aborted'
      | 'busy'
      | 'http'
      | 'invalid-request'
      | 'invalid-response'
      | 'timeout'
      | 'unavailable',
    readonly status?: number,
  ) {
    super(message);
    this.name = 'CompanionClientError';
  }
}

export interface CompanionClientOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
}

function combineAbortSignals(
  signal: AbortSignal | undefined,
  timeoutMs: number,
): { signal: AbortSignal; cleanup(): void; timedOut(): boolean } {
  const controller = new AbortController();
  let didTimeOut = false;
  const onAbort = () => controller.abort(signal?.reason);
  signal?.addEventListener('abort', onAbort, { once: true });
  const timer = globalThis.setTimeout(() => {
    didTimeOut = true;
    controller.abort();
  }, timeoutMs);
  return {
    signal: controller.signal,
    cleanup: () => {
      globalThis.clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
    },
    timedOut: () => didTimeOut,
  };
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    throw new CompanionClientError(
      'Companion returned malformed JSON.',
      'invalid-response',
      response.status,
    );
  }
}

async function diagnosticHttpMessage(response: Response): Promise<string> {
  try {
    const value = (await response.json()) as {
      error?: unknown;
      code?: unknown;
      diagnostics?: {
        requestId?: unknown;
        elapsedMs?: unknown;
        exitCode?: unknown;
        candidatesSubmitted?: unknown;
        stderrExcerpt?: unknown;
      };
    };
    const diagnostics = value.diagnostics;
    const summary = diagnostics
      ? [
          typeof diagnostics.elapsedMs === 'number'
            ? `${(diagnostics.elapsedMs / 1000).toFixed(1)}秒`
            : null,
          typeof diagnostics.exitCode === 'number'
            ? `終了コード ${diagnostics.exitCode}`
            : '終了コードなし',
          diagnostics.candidatesSubmitted === true
            ? '候補提出あり'
            : '候補提出なし',
        ]
          .filter(Boolean)
          .join(' / ')
      : '';
    const detail =
      diagnostics && typeof diagnostics.stderrExcerpt === 'string'
        ? `\n診断: ${diagnostics.stderrExcerpt}`
        : '';
    const request =
      diagnostics && typeof diagnostics.requestId === 'string'
        ? ` [${diagnostics.requestId}]`
        : '';
    const code = typeof value.code === 'string' ? ` ${value.code}` : '';
    const reason = typeof value.error === 'string' ? ` ${value.error}` : '';
    return `Companion HTTP ${response.status}${code}${request}.${reason}${summary ? ` (${summary})` : ''}${detail}`;
  } catch {
    return `Companion returned HTTP ${response.status}.`;
  }
}

export function createCompanionClient(
  options: CompanionClientOptions = {},
): CompanionClient {
  const fetcher = options.fetch ?? globalThis.fetch;
  const baseUrl = (options.baseUrl ?? resolveDefaultCompanionUrl()).replace(
    /\/+$/,
    '',
  );
  const timeoutMs = options.timeoutMs ?? DEFAULT_COMPANION_TIMEOUT_MS;

  async function request(
    path: string,
    init: RequestInit,
    signal?: AbortSignal,
  ): Promise<Response> {
    const combined = combineAbortSignals(signal, timeoutMs);
    try {
      return await fetcher(`${baseUrl}${path}`, {
        ...init,
        signal: combined.signal,
      });
    } catch (error) {
      if (combined.timedOut()) {
        throw new CompanionClientError(
          'Companion request timed out.',
          'timeout',
        );
      }
      if (signal?.aborted) {
        throw new CompanionClientError('Request cancelled.', 'aborted');
      }
      throw new CompanionClientError(
        error instanceof Error
          ? `Companion is unavailable: ${error.message}`
          : 'Companion is unavailable.',
        'unavailable',
      );
    } finally {
      combined.cleanup();
    }
  }

  return {
    async health(signal?: AbortSignal): Promise<CompanionHealth> {
      try {
        const response = await request('/health', { method: 'GET' }, signal);
        if (!response.ok) {
          return {
            connected: false,
            codexAvailable: false,
            message: `Codex Companion returned HTTP ${response.status}.`,
          };
        }
        return validateHealth(await readJson(response));
      } catch (error) {
        if (
          error instanceof CompanionClientError &&
          (error.code === 'aborted' || error.code === 'timeout')
        ) {
          throw error;
        }
        return {
          connected: false,
          codexAvailable: false,
          message:
            'Codex Companion未接続。ローカルでCompanionを起動してください。',
        };
      }
    },

    async generateCandidates(
      generationRequest: PoseGenerationRequest,
      signal?: AbortSignal,
    ): Promise<PoseGenerationResponse> {
      const prompt = generationRequest.prompt.trim();
      if (
        !generationRequest.requestId ||
        !prompt ||
        prompt.length > MAX_PROMPT_LENGTH ||
        !isPoseState(generationRequest.currentPose)
      ) {
        throw new CompanionClientError(
          'Invalid pose generation request.',
          'invalid-request',
        );
      }
      const response = await request(
        '/api/pose-candidates',
        {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ ...generationRequest, prompt }),
        },
        signal,
      );
      if (!response.ok) {
        const message = await diagnosticHttpMessage(response);
        throw new CompanionClientError(
          response.status === 429
            ? 'Another generation is in progress.'
            : message,
          response.status === 429 ? 'busy' : 'http',
          response.status,
        );
      }
      try {
        return validateGenerationResponse(
          await readJson(response),
          generationRequest.requestId,
        );
      } catch (error) {
        if (error instanceof CompanionClientError) throw error;
        throw new CompanionClientError(
          error instanceof Error ? error.message : 'Invalid response.',
          'invalid-response',
          response.status,
        );
      }
    },
  };
}
