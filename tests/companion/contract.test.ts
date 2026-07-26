import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import type { CompanionConfig } from '../../companion/src/config';
import { loadConfig } from '../../companion/src/config';
import { createCompanionServer } from '../../companion/src/server';
import type { CodexRunner } from '../../companion/src/codex/runner';
import { standingPoseFixture } from '../fixtures/standingPose';

const config: CompanionConfig = {
  host: '127.0.0.1',
  port: 4317,
  allowedOrigins: new Set(['http://127.0.0.1:4317', 'http://127.0.0.1:5173']),
  frontendDist: 'Z:\\path-that-does-not-exist',
  workspaceRoot: process.cwd(),
  requestTimeoutMs: 100,
};

const unavailableRunner: CodexRunner = {
  version: async () => undefined,
  run: async () => ({ exitCode: 1, stderr: '' }),
};

async function withServer(
  callback: (url: string) => Promise<void>,
): Promise<void> {
  const server = createCompanionServer({ config, runner: unavailableRunner });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address() as AddressInfo;
  try {
    await callback(`http://127.0.0.1:${port}`);
  } finally {
    server.close();
    await once(server, 'close');
  }
}

describe('Companion HTTP contract', () => {
  it('uses the same 300 second diagnostic budget as the browser', () => {
    expect(loadConfig({}, process.cwd()).requestTimeoutMs).toBe(300_000);
  });

  it('reports connected server and unavailable Codex without failing', async () => {
    await withServer(async (url) => {
      const response = await fetch(`${url}/health`);
      expect(response.status).toBe(200);
      expect(await response.json()).toMatchObject({
        connected: true,
        codexAvailable: false,
      });
    });
  });

  it('returns bounded failure diagnostics for Codex CLI errors', async () => {
    await withServer(async (url) => {
      const response = await fetch(`${url}/api/pose-candidates`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          requestId: 'diagnostic-request',
          prompt: '右腕を上げる',
          currentPose: standingPoseFixture,
        }),
      });
      expect(response.status).toBe(502);
      expect(await response.json()).toMatchObject({
        code: 'cli-failed',
        diagnostics: {
          requestId: 'diagnostic-request',
          exitCode: 1,
          candidatesSubmitted: false,
          elapsedMs: expect.any(Number),
        },
      });
    });
  });

  it('allows the Vite origin and rejects all other browser origins', async () => {
    await withServer(async (url) => {
      const allowed = await fetch(`${url}/health`, {
        headers: { origin: 'http://127.0.0.1:5173' },
      });
      expect(allowed.headers.get('access-control-allow-origin')).toBe(
        'http://127.0.0.1:5173',
      );
      const rejected = await fetch(`${url}/health`, {
        headers: { origin: 'https://example.invalid' },
      });
      expect(rejected.status).toBe(403);
    });
  });

  it('rejects JSON bodies larger than 64 KiB before generation', async () => {
    await withServer(async (url) => {
      const response = await fetch(`${url}/api/pose-candidates`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ prompt: 'x'.repeat(65 * 1024) }),
      });
      expect(response.status).toBe(413);
    });
  });

  it('advertises exactly the three permitted MCP tools', async () => {
    await withServer(async (url) => {
      const response = await fetch(`${url}/mcp`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          method: 'tools/list',
          params: {},
        }),
      });
      const payload = (await response.json()) as {
        result: { tools: Array<{ name: string }> };
      };
      expect(payload.result.tools.map((tool) => tool.name)).toEqual([
        'get_pose_request',
        'list_pose_templates',
        'submit_pose_candidates',
      ]);
    });
  });
});
