'use client';

interface ChapterFile {
  file: File;
  title: string;
  content: string;
  order: number;
}

interface ChapterFileListProps {
  chapters: ChapterFile[];
  onMove: (index: number, direction: 'up' | 'down') => void;
  onRemove: (index: number) => void;
  disabled?: boolean;
}

export function ChapterFileList({ chapters, onMove, onRemove, disabled }: ChapterFileListProps) {
  if (chapters.length === 0) return null;

  const totalChars = chapters.reduce((sum, ch) => sum + ch.content.length, 0);

  return (
    <div>
      <label className="block text-sm font-medium mb-3 text-[var(--text-secondary)]">
        章节列表
        <span className="text-[var(--text-muted)] font-normal ml-2">
          ({chapters.length} 章, {totalChars.toLocaleString()} 字)
        </span>
      </label>
      <div className="bg-[var(--bg-card)] border border-[var(--border-subtle)] rounded-xl overflow-hidden">
        {chapters.map((chapter, index) => (
          <div
            key={`${chapter.file.name}-${index}`}
            className="flex items-center p-4 gap-4 border-b border-[var(--border-subtle)] last:border-b-0"
          >
            <div className="w-8 h-8 bg-[var(--bg-tertiary)] rounded-lg flex items-center justify-center text-sm font-semibold text-[var(--text-muted)] shrink-0">
              {chapter.order}
            </div>

            <div className="flex-1 min-w-0">
              <p className="text-[var(--text-primary)] font-medium m-0 whitespace-nowrap overflow-hidden text-ellipsis">
                {chapter.title}
              </p>
              <p className="text-[var(--text-muted)] text-xs mt-1">
                {chapter.content.length.toLocaleString()} 字 · {chapter.file.name}
              </p>
            </div>

            <div className="flex gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onMove(index, 'up')}
                disabled={index === 0 || disabled}
                className="w-8 h-8 rounded-md flex items-center justify-center transition-all disabled:opacity-30 disabled:cursor-not-allowed"
                title="上移"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--text-secondary)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="18 15 12 9 6 15"></polyline>
                </svg>
              </button>

              <button
                type="button"
                onClick={() => onMove(index, 'down')}
                disabled={index === chapters.length - 1 || disabled}
                className="w-8 h-8 rounded-md flex items-center justify-center transition-all disabled:opacity-30 disabled:cursor-not-allowed"
                title="下移"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--text-secondary)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="6 9 12 15 18 9"></polyline>
                </svg>
              </button>

              <button
                type="button"
                onClick={() => onRemove(index)}
                disabled={disabled}
                className="w-8 h-8 rounded-md flex items-center justify-center transition-all hover:bg-[rgba(255,69,58,0.1)]"
                title="移除"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--error)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18"></line>
                  <line x1="6" y1="6" x2="18" y2="18"></line>
                </svg>
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
