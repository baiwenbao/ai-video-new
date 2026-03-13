'use client';

interface StepProgressProps {
  currentStep: number;
}

const STEPS = ['解析', '角色', '旁白', '场景', '时间线'];

export function StepProgress({ currentStep }: StepProgressProps) {
  const getCircleClass = (stepIndex: number) => {
    const baseStyles = 'w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-semibold transition-all duration-200';
    if (stepIndex < currentStep) return `${baseStyles} bg-[var(--accent-primary)] text-[#0a0a0b]`;
    if (stepIndex === currentStep) return `${baseStyles} bg-[var(--accent-secondary)] text-[#0a0a0b]`;
    return `${baseStyles} bg-[var(--bg-tertiary)] text-[var(--text-muted)]`;
  };

  const getLineClass = (stepIndex: number) => {
    const baseStyles = 'w-5 h-[2px] transition-all duration-200';
    return stepIndex < currentStep
      ? `${baseStyles} bg-[var(--accent-primary)]`
      : `${baseStyles} bg-[var(--border-subtle)]`;
  };

  return (
    <div className="flex items-center gap-1">
      {STEPS.map((step, i) => (
        <div key={step} className="flex items-center gap-1">
          <div className={getCircleClass(i)}>
            {i + 1}
          </div>
          {i < STEPS.length - 1 && (
            <div className={getLineClass(i)} />
          )}
        </div>
      ))}
    </div>
  );
}
