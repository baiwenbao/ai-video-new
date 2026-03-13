interface GeneratorProgressProps {
  step: string;
  progress: number;
}

export function GeneratorProgress({ step, progress }: GeneratorProgressProps) {
  return (
    <div className="bg-[var(--bg-card)] border border-[var(--border-subtle)] rounded-xl p-4 mb-6">
      <div className="flex items-center justify-between mb-3">
        <span className="text-sm font-medium text-[var(--text-primary)]">{step}</span>
        <span className="text-sm font-semibold text-[var(--accent-primary)]">{progress}%</span>
      </div>
      <div className="w-full h-2 bg-[var(--bg-tertiary)] rounded-full overflow-hidden">
        <div className="h-full bg-[var(--accent-primary)] transition-all" style={{ width: `${progress}%` }} />
      </div>
    </div>
  );
}
