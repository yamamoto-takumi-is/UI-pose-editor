import { useEffect, useState } from 'react';

const STEPS = [
  {
    target: 'editor',
    title: '直接動かす',
    text: '人形の手足や胴体をドラッグして調整します。',
  },
  {
    target: 'sketch',
    title: '全身を描く',
    text: '全身スケッチの解釈候補を確認して適用します。',
  },
  {
    target: 'toolbar',
    title: '画像を保存',
    text: '上の画像保存からPNGまたはJPEGを選びます。',
  },
] as const;

export interface TutorialProps {
  open: boolean;
  reducedMotion?: boolean;
  onClose(): void;
  onEditingBlockedChange?(blocked: boolean): void;
}

export function Tutorial({
  open,
  reducedMotion = false,
  onClose,
  onEditingBlockedChange,
}: TutorialProps) {
  const [step, setStep] = useState(0);
  useEffect(() => {
    onEditingBlockedChange?.(open);
    if (open) setStep(0);
    return () => onEditingBlockedChange?.(false);
  }, [open, onEditingBlockedChange]);
  if (!open) return null;
  const item = STEPS[step];
  const next = () => {
    if (step === STEPS.length - 1) onClose();
    else setStep((value) => value + 1);
  };
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="操作チュートリアル"
      data-target={item.target}
      data-reduced-motion={reducedMotion}
      onKeyDown={(event) => {
        if (event.key === 'Enter') next();
        if (event.key === 'Escape') onClose();
      }}
    >
      <div
        aria-hidden="true"
        className={reducedMotion ? 'tutorial-cursor-static' : 'tutorial-cursor'}
      />
      <p>
        {step + 1} / {STEPS.length}
      </p>
      <h2>{item.title}</h2>
      <p>{item.text}</p>
      <button
        type="button"
        onClick={() => setStep((value) => Math.max(0, value - 1))}
        disabled={step === 0}
      >
        戻る
      </button>
      <button type="button" onClick={next}>
        {step === 2 ? '完了' : '次へ'}
      </button>
      <button type="button" onClick={onClose}>
        スキップ
      </button>
    </div>
  );
}
