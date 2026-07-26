import { createReadStream, existsSync, statSync } from 'node:fs';
import {
  createServer as createHttpServer,
  type IncomingMessage,
  type ServerResponse,
} from 'node:http';
import { extname, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createCodexRunner, type CodexRunner } from './codex/runner.js';
import { GenerationError, PoseGenerator } from './codex/generate.js';
import { loadConfig, type CompanionConfig } from './config.js';
import { handleMcpRequest, sendMcpResponse } from './mcp/protocol.js';
import { createPoseMcpTools, type PoseMcpTools } from './mcp/tools.js';
import {
  InputValidationError,
  MAX_JSON_BYTES,
  parseGenerationRequest,
} from './schemas/validation.js';
import { PoseRequestStore } from './store/requestStore.js';

interface ServerDependencies {
  config?: CompanionConfig;
  runner?: CodexRunner;
  store?: PoseRequestStore;
  tools?: PoseMcpTools;
}

class BodyTooLargeError extends Error {}

async function readJson(request: IncomingMessage): Promise<unknown> {
  const declaredLength = Number(request.headers['content-length']);
  if (Number.isFinite(declaredLength) && declaredLength > MAX_JSON_BYTES) {
    throw new BodyTooLargeError();
  }
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buffer.length;
    if (size > MAX_JSON_BYTES) throw new BodyTooLargeError();
    chunks.push(buffer);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new InputValidationError('Request body must be valid JSON.');
  }
}

function json(
  response: ServerResponse<IncomingMessage>,
  status: number,
  value: unknown,
  origin?: string,
) {
  response.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    ...(origin
      ? {
          'access-control-allow-origin': origin,
          vary: 'Origin',
        }
      : {}),
  });
  response.end(JSON.stringify(value));
}

function allowedOrigin(
  request: IncomingMessage,
  config: CompanionConfig,
): string | undefined | false {
  const origin = request.headers.origin;
  if (origin === undefined) return undefined;
  return config.allowedOrigins.has(origin) ? origin : false;
}

function serveStatic(
  pathname: string,
  response: ServerResponse<IncomingMessage>,
  config: CompanionConfig,
): boolean {
  if (!existsSync(config.frontendDist)) return false;
  const relative =
    pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  const target = resolve(config.frontendDist, relative);
  const rootPrefix = `${resolve(config.frontendDist)}${sep}`;
  if (
    !target.startsWith(rootPrefix) ||
    !existsSync(target) ||
    !statSync(target).isFile()
  ) {
    return false;
  }
  const contentTypes: Record<string, string> = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
  };
  response.writeHead(200, {
    'content-type': contentTypes[extname(target)] ?? 'application/octet-stream',
    'x-content-type-options': 'nosniff',
  });
  createReadStream(target).pipe(response);
  return true;
}

export function createCompanionServer(dependencies: ServerDependencies = {}) {
  const config = dependencies.config ?? loadConfig();
  const store = dependencies.store ?? new PoseRequestStore();
  const runner = dependencies.runner ?? createCodexRunner(config);
  const tools = dependencies.tools ?? createPoseMcpTools(store);
  const generator = new PoseGenerator(store, runner, config);
  let codexVersion: string | undefined;
  void runner.version().then((version) => {
    codexVersion = version;
  });

  return createHttpServer(async (request, response) => {
    const requestUrl = new URL(
      request.url ?? '/',
      `http://${config.host}:${config.port}`,
    );
    const origin = allowedOrigin(request, config);
    if (origin === false) {
      json(response, 403, { error: 'Origin is not allowed.' });
      return;
    }
    if (request.method === 'OPTIONS') {
      if (!origin) {
        json(response, 403, { error: 'Origin is required.' });
        return;
      }
      response.writeHead(204, {
        'access-control-allow-origin': origin,
        'access-control-allow-methods': 'GET, POST, OPTIONS',
        'access-control-allow-headers':
          'content-type, mcp-protocol-version, mcp-session-id',
        vary: 'Origin',
      });
      response.end();
      return;
    }
    try {
      if (request.method === 'GET' && requestUrl.pathname === '/health') {
        json(
          response,
          200,
          {
            connected: true,
            codexAvailable: Boolean(codexVersion),
            ...(codexVersion ? { version: codexVersion } : {}),
            message: codexVersion
              ? 'Codex Companion is ready.'
              : 'Codex CLI is not available or not authenticated.',
          },
          origin,
        );
        return;
      }
      if (
        request.method === 'POST' &&
        requestUrl.pathname === '/api/pose-candidates'
      ) {
        const controller = new AbortController();
        const cancel = () => controller.abort();
        request.once('aborted', cancel);
        response.once('close', () => {
          if (!response.writableEnded) cancel();
        });
        const generationRequest = parseGenerationRequest(
          await readJson(request),
        );
        const startedAt = Date.now();
        console.info(`[${generationRequest.requestId}] generation started`);
        const result = await generator.generate(
          generationRequest,
          controller.signal,
        );
        console.info(
          `[${generationRequest.requestId}] generation completed elapsedMs=${Date.now() - startedAt} candidates=${result.candidates.length}`,
        );
        json(response, 200, result, origin);
        return;
      }
      if (request.method === 'POST' && requestUrl.pathname === '/mcp') {
        sendMcpResponse(
          response,
          handleMcpRequest(await readJson(request), tools),
        );
        return;
      }
      if (
        request.method === 'GET' &&
        serveStatic(requestUrl.pathname, response, config)
      ) {
        return;
      }
      json(response, 404, { error: 'Not found.' }, origin);
    } catch (error) {
      if (error instanceof GenerationError) {
        console.error(
          JSON.stringify({
            event: 'generation-failed',
            code: error.code,
            ...error.diagnostics,
          }),
        );
      }
      const status =
        error instanceof BodyTooLargeError
          ? 413
          : error instanceof InputValidationError
            ? 400
            : error instanceof GenerationError && error.code === 'busy'
              ? 429
              : error instanceof GenerationError && error.code === 'timeout'
                ? 504
                : 502;
      json(
        response,
        status,
        {
          error:
            error instanceof Error ? error.message : 'Unexpected server error.',
          ...(error instanceof GenerationError
            ? {
                code: error.code,
                ...(error.diagnostics
                  ? { diagnostics: error.diagnostics }
                  : {}),
              }
            : {}),
        },
        origin,
      );
    }
  });
}

export function startCompanionServer(config = loadConfig()) {
  const server = createCompanionServer({ config });
  server.listen(config.port, config.host, () => {
    console.info(
      `Pose Companion listening on http://${config.host}:${config.port}`,
    );
  });
  return server;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  startCompanionServer();
}
