'use client';

interface ProjectNameInputProps {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}

export function ProjectNameInput({ value, onChange, disabled }: ProjectNameInputProps) {
  return (
    <div>
      <label className="block text-sm font-medium mb-3 text-[var(--text-secondary)]">
        项目名称
      </label>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full px-5 py-4 bg-[var(--bg-card)] border border-[var(--border-subtle)] rounded-xl text-[var(--text-primary)] text-base outline-none transition-all focus:border-[var(--accent-primary)] focus:ring-[3px] focus:ring-[rgba(212,168,83,0.15)]"
        placeholder="输入项目名称"
        disabled={disabled}
      />
    </div>
  );
}
