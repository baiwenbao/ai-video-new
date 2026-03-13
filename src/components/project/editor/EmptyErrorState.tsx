'use client';

import Link from 'next/link';

interface EmptyErrorStateProps {
  error: string;
}

export function EmptyErrorState({ error }: EmptyErrorStateProps) {
  return (
    <main className="min-h-screen bg-[var(--gradient-hero)] p-8">
      <div className="max-w-[900px] mx-auto">
        <div className="text-[var(--error)] text-center p-4 bg-[var(--error-bg)] rounded-xl border border-[var(--error-border)] mb-4">
          {error}
        </div>
        <div className="text-center">
          <Link
            href="/"
            className="inline-flex items-center text-[var(--text-secondary)] hover:text-[var(--accent-primary)] transition-colors"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="mr-2">
              <line x1="19" y1="12" x2="5" y2="12"></line>
              <polyline points="12 19 5 12 12 5"></polyline>
            </svg>
            返回首页
          </Link>
        </div>
      </div>
    </main>
  );
}
