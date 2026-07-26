import { resolve } from 'node:path';

export interface CompanionConfig {
  readonly host: '127.0.0.1';
  readonly port: number;
  readonly allowedOrigins: ReadonlySet<string>;
  readonly frontendDist: string;
  readonly workspaceRoot: string;
  readonly requestTimeoutMs: number;
}

function parsePort(value: string | undefined): number {
  if (value === undefined) return 4317;
  const port = Number(value);
  if (!Number.isInteger(port) || port < 1024 || port > 65535) {
    throw new Error(
      'POSE_COMPANION_PORT must be an integer from 1024 to 65535.',
    );
  }
  return port;
}

export function loadConfig(
  environment: NodeJS.ProcessEnv = process.env,
  workspaceRoot = resolve(import.meta.dirname, '..', '..'),
): CompanionConfig {
  const port = parsePort(environment.POSE_COMPANION_PORT);
  const ownOrigin = `http://127.0.0.1:${port}`;
  const developmentOrigin =
    environment.POSE_COMPANION_DEV_ORIGIN ?? 'http://127.0.0.1:5173';
  return {
    host: '127.0.0.1',
    port,
    allowedOrigins: new Set([ownOrigin, developmentOrigin]),
    frontendDist: resolve(workspaceRoot, 'dist'),
    workspaceRoot,
    requestTimeoutMs: 120_000,
  };
}
