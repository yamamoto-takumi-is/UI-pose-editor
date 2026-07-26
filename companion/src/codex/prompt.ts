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
  const canonicalExample = JSON.stringify({
    requestId: request.requestId,
    candidates: [
      {
        label: 'Subtle',
        description: 'A small version of the requested change.',
        commands: [
          {
            type: 'rotateJoint',
            joint: 'rightShoulder',
            deltaRadians: -0.25,
          },
        ],
        confidence: 0.8,
      },
      {
        label: 'Moderate',
        description: 'A medium version of the requested change.',
        commands: [
          {
            type: 'moveEffector',
            effector: 'rightHand',
            target: { x: 250, y: 180 },
          },
        ],
        confidence: 0.75,
      },
      {
        label: 'Strong',
        description: 'A large version of the requested change.',
        commands: [
          {
            type: 'setJoint',
            joint: 'rightElbow',
            radians: -0.5,
          },
        ],
        confidence: 0.7,
      },
    ],
  });
  return [
    'Use only pose_editor MCP tools.',
    `Request: ${request.requestId}`,
    'Read it with get_pose_request. Submit exactly 3 meaningfully different candidates with submit_pose_candidates.',
    'Each candidate must contain only valid PoseCommand changes from currentPose and explain its difference.',
    'Canonical submit_pose_candidates arguments example (structure only; choose commands and values that match the actual request):',
    canonicalExample,
    template
      ? `Deterministic whole-body hint: call list_pose_templates and consider applyTemplate("${template}") as a starting point.`
      : 'Call list_pose_templates only when the request clearly describes a whole-body pose.',
    "Coordinate convention: left/right always mean the character's anatomical sides. In the front-facing canvas, character-left is screen-right and character-right is screen-left. Never mirror joint or effector IDs to match screen sides.",
    ...(template === 'running'
      ? [
          'Running invariant: use contralateral pairs (character-right arm with character-left leg, and character-left arm with character-right leg) and avoid accidental limb crossing.',
        ]
      : []),
    'Do not use any other tool or modify anything.',
  ].join('\n');
}
