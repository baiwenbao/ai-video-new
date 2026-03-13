interface EmptyStateProps {
  title?: string;
  description?: string;
}

export function EmptyState({ title = '暂无项目', description = '点击上方按钮创建您的第一个漫画视频项目' }: EmptyStateProps) {
  return (
    <div className="bg-[var(--bg-card)] border border-[var(--border-subtle)] rounded-[16px] p-16 text-center shadow-[var(--shadow-card)]">
      <div className="w-20 h-20 mx-auto mb-6 bg-[var(--bg-tertiary)] rounded-full flex items-center justify-center">
        <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="var(--accent-primary)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/>
          <circle cx="12" cy="13" r="3"/>
        </svg>
      </div>
      <h3 className="text-xl font-semibold mb-3 text-[var(--text-primary)] m-0">{title}</h3>
      <p className="text-[var(--text-muted)] max-w-[400px] mx-auto m-0">{description}</p>
    </div>
  );
}
