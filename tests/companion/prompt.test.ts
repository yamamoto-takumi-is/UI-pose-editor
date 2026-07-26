import {
  buildCodexPrompt,
  suggestedTemplate,
} from '../../companion/src/codex/prompt';
import { assertSubmitPoseCandidatesArguments } from '../../companion/src/mcp/inputSchema';
import { standingPoseFixture } from '../fixtures/standingPose';

const request = {
  requestId: 'prompt-1',
  prompt: '人物の右腕をもっと上げて',
  currentPose: standingPoseFixture,
};

describe('fixed Codex generation prompt', () => {
  it.each([
    ['クラーク博士のポーズ', 'clark'],
    ['力強く走っている全身', 'running'],
    ['相撲の四股を踏む姿勢', 'shiko'],
    ['全身をまっすぐな立位にする', 'standing'],
  ])('selects a deterministic template for %s', (prompt, expected) => {
    expect(suggestedTemplate(prompt)).toBe(expected);
  });

  it('does not infer a whole-body template from a local edit', () => {
    expect(suggestedTemplate(request.prompt)).toBeUndefined();
  });

  it('keeps request data behind MCP and fixes the three-candidate contract', () => {
    const prompt = buildCodexPrompt(request);
    expect(prompt).toContain('Request: prompt-1');
    expect(prompt).toContain('exactly 3');
    expect(prompt).not.toContain(request.prompt);
    expect(prompt).not.toContain(JSON.stringify(request.currentPose));
  });

  it('includes one canonical valid submission example', () => {
    const prompt = buildCodexPrompt(request);
    const exampleLine = prompt
      .split('\n')
      .find((line) => line.startsWith('{"requestId":'));
    expect(exampleLine).toBeDefined();
    const example = JSON.parse(exampleLine!) as {
      requestId: string;
      candidates: Array<{
        label: string;
        description: string;
        commands: Array<{ type: string }>;
      }>;
    };
    expect(example).toMatchObject({ requestId: 'prompt-1' });
    expect(example.candidates).toHaveLength(3);
    expect(
      example.candidates.every((candidate) => candidate.commands.length > 0),
    ).toBe(true);
    const rightHandMove = example.candidates
      .flatMap((candidate) => candidate.commands)
      .find((command) => command.type === 'moveEffector') as
      { target: { x: number; y: number } } | undefined;
    expect(rightHandMove?.target.x).toBeLessThan(request.currentPose.torso.x);
    expect(() =>
      assertSubmitPoseCandidatesArguments(
        example as unknown as Record<string, unknown>,
      ),
    ).not.toThrow();
  });

  it('adds a deterministic template hint for explicit whole-body requests', () => {
    const prompt = buildCodexPrompt({
      ...request,
      prompt: '走っている全身ポーズ',
    });
    expect(prompt).toContain('applyTemplate("running")');
    expect(prompt).toContain('character-left is screen-right');
    expect(prompt).toContain('character-right arm with character-left leg');
    expect(prompt).toContain('avoid accidental limb crossing');
  });
});
