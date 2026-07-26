import type { IncomingMessage, ServerResponse } from 'node:http';
import { InputValidationError } from '../schemas/validation.js';
import type { PoseMcpTools } from './tools.js';

interface JsonRpcRequest {
  jsonrpc: '2.0';
  id?: string | number | null;
  method: string;
  params?: unknown;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const toolDefinitions = [
  {
    name: 'get_pose_request',
    description: 'Read the local pose request identified by requestId.',
    inputSchema: {
      type: 'object',
      properties: { requestId: { type: 'string' } },
      required: ['requestId'],
      additionalProperties: false,
    },
  },
  {
    name: 'list_pose_templates',
    description: 'List the fixed pose templates and their meanings.',
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
  },
  {
    name: 'submit_pose_candidates',
    description:
      'Submit exactly three meaningfully different candidates expressed only as allowed PoseCommand arrays.',
    inputSchema: {
      type: 'object',
      properties: {
        requestId: { type: 'string' },
        candidates: { type: 'array', minItems: 3, maxItems: 3 },
      },
      required: ['requestId', 'candidates'],
      additionalProperties: false,
    },
  },
] as const;

function rpcResult(id: JsonRpcRequest['id'], result: unknown) {
  return { jsonrpc: '2.0', id: id ?? null, result };
}

function rpcError(id: JsonRpcRequest['id'], code: number, message: string) {
  return { jsonrpc: '2.0', id: id ?? null, error: { code, message } };
}

function toolContent(value: unknown) {
  return {
    content: [{ type: 'text', text: JSON.stringify(value) }],
    structuredContent: value,
  };
}

export function handleMcpRequest(
  value: unknown,
  tools: PoseMcpTools,
): Record<string, unknown> | null {
  if (
    !isRecord(value) ||
    value.jsonrpc !== '2.0' ||
    typeof value.method !== 'string'
  ) {
    return rpcError(null, -32600, 'Invalid JSON-RPC request.');
  }
  const request = value as unknown as JsonRpcRequest;
  if (
    request.method === 'notifications/initialized' &&
    request.id === undefined
  ) {
    return null;
  }
  try {
    switch (request.method) {
      case 'initialize':
        return rpcResult(request.id, {
          protocolVersion: '2025-03-26',
          capabilities: { tools: {} },
          serverInfo: { name: 'pose-editor', version: '0.1.0' },
        });
      case 'tools/list':
        return rpcResult(request.id, { tools: toolDefinitions });
      case 'tools/call': {
        if (
          !isRecord(request.params) ||
          typeof request.params.name !== 'string'
        ) {
          throw new InputValidationError('Invalid tools/call parameters.');
        }
        const args = request.params.arguments;
        if (!isRecord(args)) {
          throw new InputValidationError('Tool arguments must be an object.');
        }
        switch (request.params.name) {
          case 'get_pose_request':
            if (
              Object.keys(args).length !== 1 ||
              typeof args.requestId !== 'string'
            )
              throw new InputValidationError('Invalid requestId.');
            return rpcResult(
              request.id,
              toolContent(tools.getPoseRequest(args.requestId)),
            );
          case 'list_pose_templates':
            if (Object.keys(args).length !== 0)
              throw new InputValidationError('This tool takes no arguments.');
            return rpcResult(
              request.id,
              toolContent(tools.listPoseTemplates()),
            );
          case 'submit_pose_candidates':
            if (
              Object.keys(args).some(
                (key) => key !== 'requestId' && key !== 'candidates',
              ) ||
              typeof args.requestId !== 'string'
            )
              throw new InputValidationError('Invalid candidate submission.');
            return rpcResult(
              request.id,
              toolContent(
                tools.submitPoseCandidates(args.requestId, args.candidates),
              ),
            );
          default:
            return rpcError(request.id, -32601, 'Unknown tool.');
        }
      }
      default:
        return rpcError(request.id, -32601, 'Method not found.');
    }
  } catch (error) {
    return rpcError(
      request.id,
      error instanceof InputValidationError ? -32602 : -32603,
      error instanceof Error ? error.message : 'Internal error.',
    );
  }
}

export function sendMcpResponse(
  response: ServerResponse<IncomingMessage>,
  payload: Record<string, unknown> | null,
): void {
  if (payload === null) {
    response.writeHead(202, {
      'mcp-protocol-version': '2025-03-26',
    });
    response.end();
    return;
  }
  response.writeHead(200, {
    'content-type': 'application/json',
    'mcp-protocol-version': '2025-03-26',
  });
  response.end(JSON.stringify(payload));
}
