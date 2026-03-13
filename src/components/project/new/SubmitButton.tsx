'use client';

interface SubmitButtonProps {
  disabled?: boolean;
  loading?: boolean;
}

export function SubmitButton({ disabled, loading }: SubmitButtonProps) {
  const isDisabled = disabled || loading;
  const baseClass = 'w-full py-4 px-8 rounded-xl text-base font-semibold transition-all flex items-center justify-center gap-2';
  const stateClass = isDisabled
    ? 'bg-[var(--bg-tertiary)] text-[var(--text-muted)] cursor-not-allowed'
    : 'bg-[var(--accent-primary)] text-[#0a0a0b] cursor-pointer';

  return (
    <button type="submit" disabled={isDisabled} className={baseClass + ' ' + stateClass}>
      {loading ? (
        <>
          <svg className="animate-spin" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="12" y1="2" x2="12" y2="6"></line>
            <line x1="12" y1="18" x2="12" y2="22"></line>
            <line x1="4.93" y1="4.93" x2="7.76" y2="7.76"></line>
            <line x1="16.24" y1="16.24" x2="19.07" y2="19.07"></line>
            <line x1="2" y1="12" x2="6" y2="12"></line>
            <line x1="18" y1="12" x2="22" y2="12"></line>
            <line x1="4.93" y1="19.07" x2="7.76" y2="16.24"></line>
            <line x1="16.24" y1="7.76" x2="19.07" y2="4.93"></line>
          </svg>
          创建中...
        </>
      ) : (
        <>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="20 6 9 17 4 12"></polyline>
          </svg>
          创建项目
        </>
      )}
    </button>
  );
}
