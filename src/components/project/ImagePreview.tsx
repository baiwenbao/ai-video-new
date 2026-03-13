'use client';

import { useEffect } from 'react';

interface ImagePreviewProps {
  name: string;
  referenceImageUrl?: string;
  basePrompt?: string;
  onClose: () => void;
}

export function ImagePreview({ name, referenceImageUrl, basePrompt, onClose }: ImagePreviewProps) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    document.body.style.overflow = 'hidden';

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'unset';
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 bg-black/85 flex items-center justify-center z-[9999] p-4 animate-in fade-in duration-200" onClick={onClose}>
      <div className="relative max-w-[90vw] max-h-[90vh] bg-[var(--bg-card)] rounded-2xl border border-[var(--border-subtle)] overflow-hidden flex flex-col" onClick={(e) => e.stopPropagation()}>
        <button className="absolute top-3 right-3 w-10 h-10 bg-[var(--bg-tertiary)] border border-[var(--border-subtle)] rounded-full text-[var(--text-primary)] text-[1.75rem] leading-none cursor-pointer flex items-center justify-center transition-all duration-200 z-10 hover:bg-[var(--bg-secondary)] hover:border-[var(--border-active)]" onClick={onClose}>×</button>

        <div className="flex items-center justify-center bg-[var(--bg-secondary)] h-[60vh] overflow-hidden">
          {referenceImageUrl ? (
            <img
              src={referenceImageUrl}
              alt={name}
              className="max-w-full max-h-full object-contain"
            />
          ) : (
            <div className="text-[var(--text-muted)] text-base">暂无图片</div>
          )}
        </div>

        <div className="px-6 py-5 border-t border-[var(--border-subtle)] bg-[var(--bg-card)]">
          <h2 className="m-0 mb-3 text-[var(--text-primary)] text-[1.5rem]">{name}</h2>
          {basePrompt && (
            <div className="mb-3">
              <h3 className="m-0 mb-2 text-[var(--text-secondary)] text-[0.85rem] font-medium uppercase tracking-wider">视觉描述</h3>
              <p className="m-0 text-[var(--text-muted)] text-[0.9rem] leading-relaxed">{basePrompt}</p>
            </div>
          )}
          <p className="mt-3 text-[var(--text-muted)] text-[0.85rem]">点击背景或按 ESC 关闭</p>
        </div>
      </div>
    </div>
  );
}
