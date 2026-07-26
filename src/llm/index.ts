export { CompanionStatus } from './CompanionStatus';
export { LLMPanel } from './LLMPanel';
export {
  CompanionClientError,
  createCompanionClient,
  DEFAULT_COMPANION_TIMEOUT_MS,
  DEFAULT_COMPANION_URL,
  resolveDefaultCompanionUrl,
} from './companionClient';
export {
  MAX_PROMPT_LENGTH,
  validateGenerationResponse,
  validateHealth,
} from './validation';
export type { CompanionStatusProps } from './CompanionStatus';
export type { LLMPanelProps, LLMPanelState } from './LLMPanel';
