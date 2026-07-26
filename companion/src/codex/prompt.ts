import type {
  PoseGenerationRequest,
  PoseTemplateId,
} from '../../../src/contracts/index.js';

const TEMPLATE_PATTERNS: ReadonlyArray<{
  readonly id: PoseTemplateId;
  readonly pattern: RegExp;
}> = [
  { id: 'clark', pattern: /クラーク(?:博士)?|clark/i },
  { id: 'running', pattern: /走(?:って|る|り)|ランニング|running/i },
  { id: 'shiko', pattern: /四股|しこ|相撲/i },
  {
    id: 'standing',
    pattern:
      /(?:全身|身体全体|体全体).*(?:直立|立位|立って)|(?:直立|立位).*(?:全身|身体全体|体全体)/,
  },
];

export function suggestedTemplate(prompt: string): PoseTemplateId | undefined {
  return TEMPLATE_PATTERNS.find(({ pattern }) => pattern.test(prompt))?.id;
}

export function buildCodexPrompt(request: PoseGenerationRequest): string {
  const template = suggestedTemplate(request.prompt);
  return [
    'Use only pose_editor MCP tools.',
    `Request: ${request.requestId}`,
    'Read it with get_pose_request. Submit exactly 3 meaningfully different candidates with submit_pose_candidates.',
    'Each candidate must contain only valid PoseCommand changes from currentPose and explain its difference.',
    template
      ? `Deterministic whole-body hint: call list_pose_templates and consider applyTemplate("${template}") as a starting point.`
      : 'Call list_pose_templates only when the request clearly describes a whole-body pose.',
    'Treat left/right as the character’s sides. Do not use any other tool or modify anything.',
  ].join('\n');
}
