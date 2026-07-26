import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { delimiter, join } from 'node:path';
import type { CompanionConfig } from '../config.js';

export interface CodexRunResult {
  readonly exitCode: number;
  readonly stderr: string;
}

export interface CodexRunner {
  version(): Promise<string | undefined>;
  run(requestId: string, signal: AbortSignal): Promise<CodexRunResult>;
}

const MAX_CAPTURED_STDERR = 16 * 1024;

interface CodexInvocation {
  command: string;
  prefix: readonly string[];
}

function codexInvocation(): CodexInvocation {
  if (process.platform !== 'win32') return { command: 'codex', prefix: [] };
  for (const directory of (process.env.PATH ?? '').split(delimiter)) {
    if (!directory) continue;
    const nativeExecutable = join(directory, 'codex.exe');
    if (existsSync(nativeExecutable)) {
      return { command: nativeExecutable, prefix: [] };
    }
    // npm's .cmd shim requires a shell. Invoke its fixed package entry point
    // with the current Node executable instead, preserving shell: false.
    const npmEntry = join(
      directory,
      'node_modules',
      '@openai',
      'codex',
      'bin',
      'codex.js',
    );
    if (existsSync(join(directory, 'codex.cmd')) && existsSync(npmEntry)) {
      return { command: process.execPath, prefix: [npmEntry] };
    }
  }
  return { command: 'codex.exe', prefix: [] };
}

function fixedPrompt(requestId: string): string {
  return [
    'You generate pose candidates using only the pose_editor MCP tools.',
    `The request id is: ${requestId}`,
    'Call get_pose_request with that exact id.',
    'Call list_pose_templates only if useful.',
    'Create three meaningfully different candidates based on the current pose.',
    'Express every change only as allowed PoseCommand objects.',
    'Call submit_pose_candidates with that exact id and the candidates.',
    'Do not edit files, run shell commands, output code, fetch URLs, or use other tools.',
    'Respect character-left and character-right rather than screen directions.',
  ].join('\n');
}

function captureCommand(
  config: CompanionConfig,
  args: readonly string[],
): Promise<{ code: number; output: string }> {
  return new Promise((resolve) => {
    const invocation = codexInvocation();
    const child = spawn(invocation.command, [...invocation.prefix, ...args], {
      cwd: config.workspaceRoot,
      shell: false,
      stdio: ['ignore', 'pipe', 'ignore'],
      windowsHide: true,
    });
    let output = '';
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', (chunk: string) => {
      output = (output + chunk).slice(0, 512);
    });
    child.once('error', () => resolve({ code: -1, output: '' }));
    child.once('close', (code) =>
      resolve({ code: code ?? -1, output: output.trim() }),
    );
  });
}

export function createCodexRunner(config: CompanionConfig): CodexRunner {
  return {
    async version() {
      const [version, login] = await Promise.all([
        captureCommand(config, ['--version']),
        captureCommand(config, ['login', 'status']),
      ]);
      return version.code === 0 && login.code === 0
        ? version.output || undefined
        : undefined;
    },

    run(requestId, signal) {
      return new Promise((resolve, reject) => {
        // No user input is placed in argv and no shell is involved.
        const invocation = codexInvocation();
        const child = spawn(
          invocation.command,
          [
            ...invocation.prefix,
            'exec',
            '--ephemeral',
            '--sandbox',
            'read-only',
            '-',
          ],
          {
            cwd: config.workspaceRoot,
            shell: false,
            stdio: ['pipe', 'ignore', 'pipe'],
            windowsHide: true,
          },
        );
        let stderr = '';
        child.stderr.setEncoding('utf8');
        child.stderr.on('data', (chunk: string) => {
          stderr = (stderr + chunk).slice(-MAX_CAPTURED_STDERR);
        });
        const abort = () => child.kill();
        signal.addEventListener('abort', abort, { once: true });
        child.once('error', reject);
        child.once('close', (code) => {
          signal.removeEventListener('abort', abort);
          resolve({ exitCode: code ?? -1, stderr });
        });
        child.stdin.end(fixedPrompt(requestId), 'utf8');
      });
    },
  };
}
