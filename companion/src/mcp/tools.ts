import type {
  CommandResult,
  PoseCandidate,
  PoseGenerationRequest,
  PoseState,
} from '../../../src/contracts/index.js';
import * as poseCoreModule from '../../../src/core/index.js';
import {
  changedPartsFor,
  InputValidationError,
  parseSubmittedCandidates,
} from '../schemas/validation.js';
import { assertSubmittedCandidates } from './inputSchema.js';
import type { PoseRequestStore } from '../store/requestStore.js';

interface PoseCore {
  validatePose(
    value: unknown,
  ): { ok: true; pose: PoseState } | { ok: false; errors: readonly string[] };
  applyPoseCommands(
    pose: PoseState,
    commands: Parameters<typeof parseSubmittedCandidates>[0] extends never
      ? never
      : readonly import('../../../src/contracts/index.js').PoseCommand[],
  ): CommandResult;
}

const defaultCore = poseCoreModule as unknown as PoseCore;

export const POSE_TEMPLATES = [
  { id: 'standing', description: '正面を向いた基準の立位' },
  { id: 'clark', description: '胸を張り、片手を腰に添えた力強い立位' },
  {
    id: 'running',
    description: '人物の右腕と左脚、左腕と右脚を対にして前後へ振る走行姿勢',
  },
  { id: 'shiko', description: '腰を落とし、両脚を大きく開いた四股姿勢' },
] as const;

export interface PoseMcpTools {
  getPoseRequest(requestId: string): PoseGenerationRequest;
  listPoseTemplates(): typeof POSE_TEMPLATES;
  submitPoseCandidates(
    requestId: string,
    value: unknown,
  ): readonly PoseCandidate[];
}

export function createPoseMcpTools(
  store: PoseRequestStore,
  core: PoseCore = defaultCore,
): PoseMcpTools {
  return {
    getPoseRequest(requestId) {
      const request = store.get(requestId);
      if (!request) throw new InputValidationError('Unknown requestId.');
      return {
        requestId: request.requestId,
        prompt: request.prompt,
        currentPose: request.currentPose,
        ...(request.previousAcceptedIntent
          ? { previousAcceptedIntent: request.previousAcceptedIntent }
          : {}),
      };
    },

    listPoseTemplates() {
      return POSE_TEMPLATES;
    },

    submitPoseCandidates(requestId, value) {
      const request = store.get(requestId);
      if (!request)
        throw new InputValidationError('requestId: unknown request.');
      const poseValidation = core.validatePose(request.currentPose);
      if (!poseValidation.ok) {
        throw new InputValidationError(
          `currentPose: ${poseValidation.errors.join('; ')}`,
        );
      }
      assertSubmittedCandidates(value);
      const submitted = parseSubmittedCandidates(value);
      const candidates = submitted.map((candidate, index): PoseCandidate => {
        const result = core.applyPoseCommands(
          poseValidation.pose,
          candidate.commands,
        );
        if (!result.ok) {
          throw new InputValidationError(
            `candidates[${index}].commands: ${result.errors.join('; ')}`,
          );
        }
        return {
          id: `${requestId}:${index + 1}`,
          source: 'llm',
          label: candidate.label,
          description: candidate.description,
          pose: result.pose,
          changedParts: changedPartsFor(candidate.commands),
          ...(candidate.confidence === undefined
            ? {}
            : { confidence: candidate.confidence }),
          warnings: result.violations.map((violation) => violation.message),
        };
      });
      const distinctPoses = new Set(
        candidates.map((candidate) => JSON.stringify(candidate.pose)),
      );
      if (distinctPoses.size !== candidates.length) {
        throw new InputValidationError(
          'candidates: must produce three different poses.',
        );
      }
      store.submit(requestId, candidates);
      return candidates;
    },
  };
}
