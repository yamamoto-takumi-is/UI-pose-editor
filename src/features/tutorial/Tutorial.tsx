import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from 'react';
import './tutorial.css';

const STEPS = [
  {
    target: 'editor',
    title: '直接編集',
    text: '人形の手足や胴体をドラッグし、キーボードでも細かく調整できます。',
  },
  {
    target: 'sketch',
    title: '全身スケッチ',
    text: '全身を描き、認識された候補を見比べてから適用します。',
  },
  {
    target: 'llm',
    title: '言葉でポーズを提案',
    text: '自然な言葉で指示し、提案された3案から仕上げたい姿勢を選びます。',
  },
  {
    target: 'save-export',
    fallbackTarget: 'toolbar',
    title: '保存・出力',
    text: '作業履歴へ保存したり、完成したポーズをPNGまたはJPEGで出力したりできます。',
  },
] as const;

interface SpotlightRect {
  top: number;
  left: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

const SPOTLIGHT_GAP = 8;
const DIALOG_GAP = 16;
const DIALOG_WIDTH = 360;
const DIALOG_FALLBACK_HEIGHT = 236;
const VIEWPORT_MARGIN = 16;

export interface TutorialProps {
  open: boolean;
  reducedMotion?: boolean;
  onClose(): void;
  onEditingBlockedChange?(blocked: boolean): void;
}

function findTarget(
  target: string,
  fallbackTarget?: string,
): HTMLElement | null {
  const selector = `[data-tutorial-target="${target}"]`;
  const fallbackSelector = fallbackTarget
    ? `[data-tutorial-target="${fallbackTarget}"]`
    : '';
  return (
    document.querySelector<HTMLElement>(selector) ??
    (fallbackSelector
      ? document.querySelector<HTMLElement>(fallbackSelector)
      : null)
  );
}

function measureTarget(element: HTMLElement | null): SpotlightRect | null {
  if (!element) return null;
  const rect = element.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return null;
  const top = Math.max(0, rect.top - SPOTLIGHT_GAP);
  const left = Math.max(0, rect.left - SPOTLIGHT_GAP);
  const right = Math.min(window.innerWidth, rect.right + SPOTLIGHT_GAP);
  const bottom = Math.min(window.innerHeight, rect.bottom + SPOTLIGHT_GAP);
  return {
    top,
    left,
    right,
    bottom,
    width: Math.max(0, right - left),
    height: Math.max(0, bottom - top),
  };
}

export function Tutorial({
  open,
  reducedMotion = false,
  onClose,
  onEditingBlockedChange,
}: TutorialProps) {
  const [step, setStep] = useState(0);
  const [spotlight, setSpotlight] = useState<SpotlightRect | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const previouslyFocusedRef = useRef<HTMLElement | null>(null);
  const wasOpenRef = useRef(false);
  const item = STEPS[step];

  useEffect(() => {
    onEditingBlockedChange?.(open);
    if (open) setStep(0);
    return () => onEditingBlockedChange?.(false);
  }, [open, onEditingBlockedChange]);

  useLayoutEffect(() => {
    if (open && !wasOpenRef.current) {
      previouslyFocusedRef.current =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
    } else if (!open && wasOpenRef.current) {
      previouslyFocusedRef.current?.focus();
    }
    wasOpenRef.current = open;
  }, [open]);

  useLayoutEffect(() => {
    if (!open) return;
    const target = findTarget(
      item.target,
      'fallbackTarget' in item ? item.fallbackTarget : undefined,
    );
    const update = () => setSpotlight(measureTarget(target));
    update();
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    const observer =
      target && typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(update)
        : null;
    if (target) observer?.observe(target);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
      observer?.disconnect();
    };
  }, [item, open]);

  useLayoutEffect(() => {
    if (!open) return;
    dialogRef.current
      ?.querySelector<HTMLButtonElement>('[data-tutorial-primary]')
      ?.focus();
  }, [open, step]);

  if (!open) return null;

  const next = () => {
    if (step === STEPS.length - 1) onClose();
    else setStep((value) => value + 1);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      onClose();
      return;
    }
    if (event.key === 'Enter' && !(event.target instanceof HTMLButtonElement)) {
      event.preventDefault();
      next();
      return;
    }
    if (event.key !== 'Tab') return;
    const focusable = Array.from(
      dialogRef.current?.querySelectorAll<HTMLButtonElement>(
        'button:not(:disabled)',
      ) ?? [],
    );
    if (focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  const dialogHeight =
    dialogRef.current?.getBoundingClientRect().height || DIALOG_FALLBACK_HEIGHT;
  const maxLeft = Math.max(
    VIEWPORT_MARGIN,
    window.innerWidth - DIALOG_WIDTH - VIEWPORT_MARGIN,
  );
  const maxTop = Math.max(
    VIEWPORT_MARGIN,
    window.innerHeight - dialogHeight - VIEWPORT_MARGIN,
  );
  const clampLeft = (left: number) =>
    Math.min(Math.max(VIEWPORT_MARGIN, left), maxLeft);
  const clampTop = (top: number) =>
    Math.min(Math.max(VIEWPORT_MARGIN, top), maxTop);
  const besideSpotlight = step < 2;
  const dialogStyle: CSSProperties = spotlight
    ? besideSpotlight
      ? {
          left: clampLeft(
            spotlight.right + DIALOG_GAP + DIALOG_WIDTH <= window.innerWidth
              ? spotlight.right + DIALOG_GAP
              : spotlight.left - DIALOG_GAP - DIALOG_WIDTH,
          ),
          top: clampTop(spotlight.top),
        }
      : {
          left: clampLeft(spotlight.left),
          top: clampTop(
            spotlight.bottom + dialogHeight + DIALOG_GAP <= window.innerHeight
              ? spotlight.bottom + DIALOG_GAP
              : spotlight.top - DIALOG_GAP - dialogHeight,
          ),
        }
    : {};

  return (
    <div
      className={`tutorial-layer${reducedMotion ? ' tutorial-reduced-motion' : ''}`}
      data-reduced-motion={reducedMotion}
      data-target={item.target}
      data-target-found={spotlight !== null}
      data-dialog-placement={besideSpotlight ? 'beside' : 'vertical'}
    >
      <div
        className={`tutorial-scrim${spotlight ? ' tutorial-scrim-with-spotlight' : ''}`}
        aria-hidden="true"
      />
      {spotlight ? (
        <div
          className="tutorial-spotlight"
          data-tutorial-spotlight
          aria-hidden="true"
          style={{
            top: spotlight.top,
            left: spotlight.left,
            width: spotlight.width,
            height: spotlight.height,
          }}
        />
      ) : null}
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="操作チュートリアル"
        aria-describedby="tutorial-description"
        className={`tutorial-dialog${spotlight ? '' : ' tutorial-dialog-fallback'}`}
        style={dialogStyle}
        onKeyDown={handleKeyDown}
      >
        <p
          className="tutorial-progress"
          aria-label={`${STEPS.length}段階中${step + 1}段階`}
        >
          {step + 1} / {STEPS.length}
        </p>
        <h2>{item.title}</h2>
        <p id="tutorial-description">{item.text}</p>
        {!spotlight ? (
          <p className="tutorial-target-note">
            この案内の対象は現在の画面には表示されていません。
          </p>
        ) : null}
        <div className="tutorial-actions">
          <button
            type="button"
            onClick={() => setStep((value) => Math.max(0, value - 1))}
            disabled={step === 0}
          >
            戻る
          </button>
          <button type="button" data-tutorial-primary onClick={next}>
            {step === STEPS.length - 1 ? '完了' : '次へ'}
          </button>
          <button type="button" onClick={onClose}>
            スキップ
          </button>
        </div>
      </div>
    </div>
  );
}
