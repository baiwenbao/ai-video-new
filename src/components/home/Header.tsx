'use client';

import Link from 'next/link';

export function Header() {
  return (
    <header className="animate-fade-in flex justify-between items-center mb-12 pb-8 border-b border-[var(--border-subtle)]">
      <div>
        <h1 className="text-[2.5rem] m-0 bg-gradient-to-r from-[var(--text-primary)] to-[var(--accent-primary)] bg-clip-text text-transparent">
          PasAI 漫解说
        </h1>
        <p className="text-[var(--text-secondary)] mt-2 text-sm">
          AI 驱动的漫画视频生成平台
        </p>
      </div>
      <Link
        href="/project/new"
        className="inline-flex items-center gap-2 px-7 py-3.5 bg-[var(--accent-primary)] text-[#0a0a0b] rounded-lg font-semibold transition-all shadow-[0_4px_14px_rgba(212,168,83,0.3)] hover:opacity-90"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <line x1="12" y1="5" x2="12" y2="19"></line>
          <line x1="5" y1="12" x2="19" y2="12"></line>
        </svg>
        创建新项目
      </Link>
    </header>
  );
}
