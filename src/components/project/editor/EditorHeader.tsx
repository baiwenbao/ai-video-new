'use client';

import Link from 'next/link';

interface EditorHeaderProps {
  projectName: string;
  statusStyle: { bg: string; color: string; text?: string };
  onDelete: () => void;
}

export function EditorHeader({ projectName, statusStyle, onDelete }: EditorHeaderProps) {
  return (
    <div className="flex items-center justify-between mb-6">
      <div className="flex items-center flex-1 min-w-0">
        <Link
          href="/"
          className="w-10 h-10 bg-[var(--bg-tertiary)] rounded-lg flex items-center justify-center text-[var(--text-secondary)] transition-all hover:border hover:border-[var(--accent-primary)] mr-4"
          title="返回首页"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="19" y1="12" x2="5" y2="12"></line>
            <polyline points="12 19 5 12 12 5"></polyline>
          </svg>
        </Link>
        <h1 className="text-2xl font-semibold text-[var(--text-primary)] truncate m-0">
          {projectName}
        </h1>
        <span
          className="px-3 py-1 rounded-full text-sm font-medium ml-4"
          style={{ background: statusStyle.bg, color: statusStyle.color }}
        >
          {statusStyle.text || '草稿'}
        </span>
      </div>
      <div className="flex items-center gap-3">
        <button
          onClick={onDelete}
          className="px-4 py-2 bg-red-500/10 text-red-500 rounded-lg text-sm font-medium transition-all hover:bg-red-500/20"
        >
          删除
        </button>
      </div>
    </div>
  );
}
