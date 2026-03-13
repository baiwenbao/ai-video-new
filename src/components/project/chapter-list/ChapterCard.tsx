'use client';

import { ChapterActionButtons } from './ChapterActionButtons';
import { ShotCard } from './ShotCard';
import type { Chapter as DomainChapter } from '@/types/domain/chapter';
import { getStatusLabel, getStatusColorClass } from '@/lib/utils/chapterState';

interface ChapterCardProps {
  chapter: DomainChapter;
  isSelected: boolean;
  isProcessing: boolean;
  regeneratingAudio: string | null;
  onToggle: () => void;
  onGenerateCharacters: (id: string) => Promise<void>;
  onGenerateAudio: (id: string) => Promise<void>;
  onProcessScenes: (id: string, options?: { generateImages?: boolean; generateVideos?: boolean }) => Promise<void>;
  onResetChapter: (id: string) => Promise<void>;
  onRegenerateAudio: (id: string) => Promise<void>;
  onParseChapter: (id: string) => Promise<void>;
  onRegenerateSceneImage: (chapterId: string, sceneId: string) => Promise<void>;
  onRegenerateSceneVideo: (chapterId: string, sceneId: string) => Promise<void>;
  onPreviewScene: (chapterId: string, sceneId: string, imageUrl?: string, videoUrl?: string, prompt?: string) => void;
  onEditScenePrompt: (chapterId: string, sceneId: string) => void;
  onUpdateScene: (chapterId: string, updatedScene: any) => void; // 新增：更新场景回调
  regeneratingSceneImage: string | null;
  regeneratingSceneVideo: string | null;
  onRenderFinalVideo?: (id: string) => Promise<void>;
  loading?: {
    parseChapter?: boolean;
    generateCharacters?: boolean;
    generateAudio?: boolean;
    processScenes?: boolean;
    resetChapter?: boolean;
    renderFinalVideo?: boolean;
  };
  parseProgress?: string | null;
}

export function ChapterCard({
  chapter,
  isSelected,
  isProcessing,
  regeneratingAudio,
  onToggle,
  onGenerateCharacters,
  onGenerateAudio,
  onProcessScenes,
  onResetChapter,
  onRegenerateAudio,
  onParseChapter,
  onRegenerateSceneImage,
  onRegenerateSceneVideo,
  onPreviewScene,
  onEditScenePrompt,
  onUpdateScene,
  regeneratingSceneImage,
  regeneratingSceneVideo,
  onRenderFinalVideo,
  loading = {},
  parseProgress,
}: ChapterCardProps) {
  // v7.1.0: 通过字段检测计算状态
  const label = getStatusLabel(chapter);
  const colorClass = getStatusColorClass(chapter);

  return (
    <div className="bg-[var(--bg-card)] border border-[var(--border-subtle)] rounded-xl overflow-hidden mb-4">
      <div
        onClick={onToggle}
        className={`p-4 cursor-pointer transition-all ${isSelected ? 'bg-[var(--bg-tertiary)]' : ''
          }`}
      >
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <span className="text-lg font-semibold text-[var(--text-primary)] whitespace-nowrap">
              第{chapter.order}章
            </span>
            <h3 className="text-base text-[var(--text-secondary)] font-medium truncate">
              {chapter.title}
            </h3>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <span className={`${colorClass} text-xs font-semibold`}>
              {label}
            </span>
            {chapter.audio?.duration && (
              <span className="text-xs text-[var(--text-muted)]">
                {Math.floor(chapter.audio.duration / 60)}:{(chapter.audio.duration % 60).toString().padStart(2, '0')}
              </span>
            )}
          </div>
        </div>
      </div>

      {isSelected && (
        <div className="p-4 border-t border-[var(--border-subtle)] flex flex-col gap-4">
          <ChapterActionButtons
            chapter={chapter}
            isSelected={isSelected}
            isProcessing={isProcessing}
            regeneratingAudio={regeneratingAudio === chapter.id}
            chapterId={chapter.id}
            onGenerateCharacters={onGenerateCharacters}
            onGenerateAudio={onGenerateAudio}
            onProcessScenes={onProcessScenes}
            onResetChapter={onResetChapter}
            onRegenerateAudio={onRegenerateAudio}
            onParseChapter={onParseChapter}
            onRenderFinalVideo={onRenderFinalVideo}
            loading={loading}
            parseProgress={parseProgress}
          />

          {chapter.scenes && chapter.scenes.length > 0 && (
            <div className="flex flex-col gap-8">
              {chapter.scenes.map((scene) => {
                const isRegeneratingImage = regeneratingSceneImage === `${chapter.id}-${scene.id}`;
                const isRegeneratingVideo = regeneratingSceneVideo === `${chapter.id}-${scene.id}`;

                return (
                  <div key={scene.id} className="bg-[var(--bg-card-secondary)] hover:bg-[var(--bg-card-elevated)] border border-[var(--border-subtle)] rounded-2xl p-5 transition-all duration-300">
                    <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-5 pb-4 border-b border-[var(--border-subtle)]">
                      <div className="flex flex-col gap-1 flex-1">
                        <div className="flex items-center gap-3">
                          <span className="px-2.5 py-0.5 bg-[var(--accent-primary)] text-[#0a0a0b] text-xs font-bold rounded-lg uppercase tracking-wider">
                            场景 {scene.order + 1}
                          </span>
                          <span className="text-sm font-medium text-[var(--text-secondary)]">
                            {scene.sceneType || '普通场景'}
                          </span>
                        </div>
                        <p className="mt-1 text-sm text-[var(--text-primary)] leading-relaxed italic opacity-80 line-clamp-2" title={scene.narration?.text}>
                          "{scene.narration?.text || '无旁白文本'}"
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {/* 场景视角预览 & 编辑提示词 */}
                        <button
                          onClick={() => onPreviewScene(chapter.id, scene.id)}
                          className="w-9 h-9 bg-[var(--bg-tertiary)] border border-[var(--border-subtle)] rounded-xl flex items-center justify-center text-[var(--text-primary)] cursor-pointer transition-all hover:bg-[var(--bg-secondary)] hover:border-[var(--border-hover)]"
                          title="预览场景"
                        >
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                            <circle cx="12" cy="12" r="3" />
                          </svg>
                        </button>
                        <button
                          onClick={() => onEditScenePrompt(chapter.id, scene.id)}
                          className="w-9 h-9 bg-[var(--bg-tertiary)] border border-[var(--border-subtle)] rounded-xl flex items-center justify-center text-[var(--text-primary)] cursor-pointer transition-all hover:bg-[var(--bg-secondary)] hover:border-[var(--border-hover)]"
                          title="编辑场景"
                        >
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                          </svg>
                        </button>

                        <div className="h-6 w-[1px] bg-[var(--border-subtle)] mx-1" />

                        <button
                          onClick={() => onRegenerateSceneImage(chapter.id, scene.id)}
                          disabled={isProcessing || isRegeneratingImage}
                          className="px-4 py-2 bg-[var(--accent-primary)] text-[#0a0a0b] text-xs font-bold rounded-xl border-none cursor-pointer transition-all hover:shadow-[0_4px_12px_rgba(var(--accent-primary-rgb),0.2)] disabled:opacity-40"
                        >
                          {isRegeneratingImage ? '生图中...' : '生成整场图片'}
                        </button>
                        <button
                          onClick={() => onRegenerateSceneVideo(chapter.id, scene.id)}
                          disabled={isProcessing || isRegeneratingVideo}
                          className="px-4 py-2 bg-[var(--bg-tertiary)] border border-[var(--border-subtle)] text-[var(--text-primary)] text-xs font-bold rounded-xl cursor-pointer transition-all hover:bg-[var(--bg-secondary)] hover:border-[var(--border-hover)] disabled:opacity-40"
                        >
                          {isRegeneratingVideo ? '生视频中...' : '生成整场视频'}
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-4">
                      {scene.shots.map((shot, shotIdx) => (
                        <ShotCard
                          key={`${scene.id}-shot-${shotIdx}`}
                          shot={shot}
                          chapterId={chapter.id}
                          sceneId={scene.id}
                          onProcessShot={async (cId: string, sId: string, sIdx: number, type: 'image' | 'video') => {
                            if ((onUpdateScene as any).handleProcessShot) {
                              await (onUpdateScene as any).handleProcessShot(cId, sId, sIdx, type);
                            }
                          }}
                          onPreview={(imageUrl: string | undefined, videoUrl: string | undefined, prompt: string | undefined) => {
                            onPreviewScene(chapter.id, scene.id, imageUrl, videoUrl, prompt);
                          }}
                          disabled={isProcessing}
                        />
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
