import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  CompanionClient,
  CompanionHealth,
  PoseCandidate,
  PoseState,
} from '../contracts';
import { CompanionStatus } from './CompanionStatus';
import { MAX_PROMPT_LENGTH } from './validation';
import styles from './llm.module.css';

export type LLMPanelState = 'checking' | 'idle' | 'submitting' | 'failed';

export interface LLMPanelProps {
  currentPose: PoseState;
  client: CompanionClient;
  previousAcceptedIntent?: string;
  onBeforeGenerate?(): boolean;
  onCandidates(candidates: readonly PoseCandidate[], intent: string): void;
}

function requestId(): string {
  return (
    globalThis.crypto?.randomUUID?.() ??
    `pose-${Date.now()}-${Math.random().toString(36).slice(2)}`
  );
}

export function LLMPanel({
  currentPose,
  client,
  previousAcceptedIntent,
  onBeforeGenerate,
  onCandidates,
}: LLMPanelProps) {
  const [prompt, setPrompt] = useState('');
  const [health, setHealth] = useState<CompanionHealth | null>(null);
  const [state, setState] = useState<LLMPanelState>('checking');
  const [message, setMessage] = useState('');
  const activeRequest = useRef<AbortController | null>(null);

  const checkHealth = useCallback(async () => {
    setState('checking');
    const controller = new AbortController();
    activeRequest.current = controller;
    try {
      const result = await client.health(controller.signal);
      setHealth(result);
      setState('idle');
    } catch {
      setHealth({
        connected: false,
        codexAvailable: false,
        message: 'Codex Companion未接続',
      });
      setState('idle');
    } finally {
      if (activeRequest.current === controller) activeRequest.current = null;
    }
  }, [client]);

  useEffect(() => {
    void checkHealth();
    return () => activeRequest.current?.abort();
  }, [checkHealth]);

  const submit = async () => {
    const intent = prompt.trim();
    if (!intent || intent.length > MAX_PROMPT_LENGTH) return;
    if (onBeforeGenerate && !onBeforeGenerate()) return;
    const controller = new AbortController();
    activeRequest.current = controller;
    setState('submitting');
    setMessage('');
    try {
      const response = await client.generateCandidates(
        {
          requestId: requestId(),
          prompt: intent,
          currentPose,
          ...(previousAcceptedIntent ? { previousAcceptedIntent } : {}),
        },
        controller.signal,
      );
      onCandidates(response.candidates, intent);
      setState('idle');
    } catch (error) {
      if (controller.signal.aborted) {
        setMessage('生成を取り消しました。');
        setState('idle');
      } else {
        setMessage(
          error instanceof Error
            ? error.message
            : '候補を生成できませんでした。',
        );
        setState('failed');
      }
    } finally {
      if (activeRequest.current === controller) activeRequest.current = null;
    }
  };

  const connected = Boolean(health?.connected && health.codexAvailable);
  return (
    <section className={styles.panel} aria-labelledby="llm-panel-title">
      <h2 id="llm-panel-title">自然言語でポーズ候補を作る</h2>
      <CompanionStatus
        health={health}
        checking={state === 'checking'}
        onRetry={checkHealth}
      />
      <p className={styles.reliabilityNote}>
        自然言語候補は、生成に時間がかかったり意図と異なったりする場合があります。
        内容を確認してから適用してください。
      </p>
      <label htmlFor="pose-intent">作りたいポーズ</label>
      <textarea
        id="pose-intent"
        value={prompt}
        maxLength={MAX_PROMPT_LENGTH}
        disabled={!connected || state === 'submitting'}
        onChange={(event) => setPrompt(event.target.value)}
        placeholder="例：人物の右腕をもっと上げて"
      />
      <span className={styles.counter}>
        {prompt.length}/{MAX_PROMPT_LENGTH}
      </span>
      <div className={styles.actions}>
        <button
          type="button"
          disabled={
            !connected || state === 'submitting' || prompt.trim().length === 0
          }
          onClick={() => void submit()}
        >
          {state === 'submitting' ? '生成中…' : '候補を生成'}
        </button>
        {state === 'submitting' ? (
          <button type="button" onClick={() => activeRequest.current?.abort()}>
            取消
          </button>
        ) : null}
        {state === 'failed' ? (
          <button type="button" onClick={() => void submit()}>
            再試行
          </button>
        ) : null}
      </div>
      {message ? (
        <p className={styles.message} role="alert">
          {message}
        </p>
      ) : null}
      <p className={styles.note}>
        候補は確認後に選択できます。自動適用されません。
      </p>
    </section>
  );
}
