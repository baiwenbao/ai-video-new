'use client';

interface Style {
  id: string;
  name: string;
  description?: string;
  thumbnail?: string;
  category?: string;
}

interface StyleSelectorProps {
  styles: Style[];
  selectedStyleId: string;
  onChange: (styleId: string) => void;
  disabled?: boolean;
  error?: string;  // ← 添加错误提示
  loading?: boolean;  // ← 添加加载状态
}

export function StyleSelector({ styles, selectedStyleId, onChange, disabled, error, loading }: StyleSelectorProps) {
  if (loading) {
    return (
      <div>
        <label className="block text-sm font-medium mb-3 text-[var(--text-secondary)]">
          画面风格 <span className="text-[var(--error)]">*</span>
        </label>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(160px,1fr))] gap-3">
          {[1, 2, 3, 4, 5, 6].map(i => (
            <div key={i} className="p-4 rounded-xl bg-[var(--bg-tertiary)] animate-pulse">
              <div className="w-full aspect-square mb-3 rounded-lg bg-[var(--bg-muted)]" />
              <div className="h-4 w-3/4 bg-[var(--bg-muted)] rounded mb-2" />
              <div className="h-3 w-full bg-[var(--bg-muted)] rounded" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (!loading && styles.length === 0) {
    return (
      <div>
        <label className="block text-sm font-medium mb-3 text-[var(--text-secondary)]">
          画面风格 <span className="text-[var(--error)]">*</span>
        </label>
        <div className="p-4 rounded-xl bg-[var(--error-bg)] border border-[var(--error-border)] text-[var(--error)] text-sm">
          暂无可用风格，请刷新页面重试
        </div>
      </div>
    );
  }

  return (
    <div>
      <label className="block text-sm font-medium mb-3 text-[var(--text-secondary)]">
        画面风格 <span className="text-[var(--error)]">*</span>
      </label>
      {error && (
        <p className="mb-2 text-sm text-[var(--error)]">{error}</p>
      )}
      <div className="grid grid-cols-[repeat(auto-fill,minmax(160px,1fr))] gap-3">
        {styles.map(style => {
          const isSelected = selectedStyleId === style.id;
          return (
            <button
              key={style.id}
              type="button"
              onClick={() => onChange(style.id)}
              disabled={disabled}
              className={`p-4 rounded-xl cursor-pointer transition-all text-left ${
                isSelected
                  ? 'bg-[var(--accent-primary)] border border-[var(--accent-primary)]'
                  : 'bg-[var(--bg-card)] border border-[var(--border-subtle)] hover:border-[var(--border-hover)]'
              }`}
            >
              {style.thumbnail ? (
                <div className="w-full aspect-square mb-3 rounded-lg overflow-hidden bg-[var(--bg-tertiary)]">
                  <img
                    src={style.thumbnail}
                    alt={style.name}
                    className="w-full h-full object-cover"
                  />
                </div>
              ) : (
                <div className="w-full aspect-square mb-3 rounded-lg bg-[var(--bg-tertiary)] flex items-center justify-center">
                  <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="var(--text-muted)" strokeWidth="1.5">
                    <rect x="3" y="3" width="18" height="18" rx="2" />
                    <circle cx="8.5" cy="8.5" r="1.5" />
                    <path d="M21 15l-5-5L5 21" />
                  </svg>
                </div>
              )}
              <p className={`font-semibold m-0 text-sm ${isSelected ? 'text-[#0a0a0b]' : 'text-[var(--text-primary)]'}`}>
                {style.name}
              </p>
              {style.description && (
                <p className={`text-xs mt-1 leading-snug ${isSelected ? 'text-[rgba(10,10,11,0.7)]' : 'text-[var(--text-muted)]'}`}>
                  {style.description}
                </p>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
