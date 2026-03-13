'use client';

import type { ReactElement } from 'react';
import type { Chapter } from '@/types/domain/chapter';

/**
 * 章节操作按钮组件（v7.1.0 - 基于字段检测的无状态设计）
 *
 * 设计原则：
 * - 所有按钮始终显示，后端验证前置条件
 * - 移除确认按钮（确认角色、确认音频、确认场景）
 * - 基于字段检测：主按钮支持重复点击，已生成时提示确认
 *
 * 字段检测规则：
 * - 待处理：scenes.length === 0
 * - 已解析：scenes.length > 0
 * - 角色已确认：scenes.length > 0
 * - 音频已确认：audio.narrationPath 存在
 * - 已完成：assets.videoPath 存在
 */
export interface ChapterActionButtonsProps {
  chapter: Chapter;  // 改为传入整个 chapter 对象
  isSelected: boolean;
  isProcessing: boolean;
  regeneratingAudio: boolean;
  chapterId: string;
  onGenerateCharacters: (id: string) => Promise<void>;
  onGenerateAudio: (id: string) => Promise<void>;
  onProcessScenes: (id: string, options?: { generateImages?: boolean; generateVideos?: boolean }) => Promise<void>;
  onResetChapter: (id: string) => Promise<void>;
  onRegenerateAudio: (id: string) => Promise<void>;
  onParseChapter: (id: string) => Promise<void>;
  onRenderFinalVideo?: (id: string) => Promise<void>;
  // loading 状态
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

export function ChapterActionButtons({
  chapter,
  isSelected,
  isProcessing,
  regeneratingAudio,
  chapterId,
  onGenerateCharacters,
  onGenerateAudio,
  onProcessScenes,
  onResetChapter,
  onRegenerateAudio,
  onParseChapter,
  onRenderFinalVideo,
  loading = {},
  parseProgress,
}: ChapterActionButtonsProps) {
  const buttonClass = 'px-3 py-1.5 bg-[var(--accent-primary)] text-[#0a0a0b] border-none rounded-lg flex items-center justify-center cursor-pointer text-sm whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed';
  const buttonClassLoading = 'px-3 py-1.5 bg-[var(--accent-primary)] text-[#0a0a0b] border-none rounded-lg flex items-center justify-center cursor-pointer text-sm whitespace-nowrap opacity-75';

  // v7.1.0: 通过字段检测判断状态
  const hasScenes = chapter.scenes && chapter.scenes.length > 0;
  // 章节最终视频路径（渲染完成后才有）
  const hasFinalVideo = !!chapter.assets?.videoPath;
  const hasError = !!chapter.error;

  const getVisibleButtons = () => {
    const buttons: ReactElement[] = [];

    // 解析按钮：始终显示（允许重新解析）
    if (isSelected && !isProcessing) {
      buttons.push(
        <button
          key="parse"
          className={loading.parseChapter ? buttonClassLoading : buttonClass}
          onClick={() => onParseChapter(chapterId)}
          aria-label="开始解析"
          disabled={!!loading.parseChapter}
        >
          {loading.parseChapter ? (
            <>
              <svg className="animate-spin -ml-1 mr-2 h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              {parseProgress ? parseProgress : '解析中...'}
            </>
          ) : '开始解析'}
        </button>
      );
    }

    // 生成角色按钮：已解析后即可显示
    if (isSelected && !isProcessing && hasScenes) {
      buttons.push(
        <button
          key="characters"
          className={loading.generateCharacters ? buttonClassLoading : buttonClass}
          onClick={() => onGenerateCharacters(chapterId)}
          aria-label="生成角色和环境图"
          disabled={!!loading.generateCharacters}
        >
          {loading.generateCharacters ? (
            <>
              <svg className="animate-spin -ml-1 mr-2 h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              生成中...
            </>
          ) : '生成角色和环境图'}
        </button>
      );
    }

    // 生成音频按钮：角色确认后显示
    if (isSelected && !isProcessing && hasScenes) {
      buttons.push(
        <button
          key="audio"
          className={loading.generateAudio ? buttonClassLoading : buttonClass}
          onClick={() => onGenerateAudio(chapterId)}
          aria-label="生成音频"
          disabled={!!loading.generateAudio}
        >
          {loading.generateAudio ? (
            <>
              <svg className="animate-spin -ml-1 mr-2 h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              生成中...
            </>
          ) : '生成音频'}
        </button>
      );
    }

    // 生成场景图按钮：始终显示
    if (isSelected && !isProcessing) {
      buttons.push(
        <button
          key="process-images"
          className={loading.processScenes ? buttonClassLoading : buttonClass}
          onClick={() => onProcessScenes(chapterId, { generateImages: true, generateVideos: false })}
          aria-label="生成场景图"
          disabled={!!loading.processScenes}
        >
          {loading.processScenes ? (
            <>
              <svg className="animate-spin -ml-1 mr-2 h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              生成中...
            </>
          ) : '生成场景图'}
        </button>
      );
    }

    // 生成场景视频按钮：始终显示
    if (isSelected && !isProcessing) {
      buttons.push(
        <button
          key="process-videos"
          className={loading.processScenes ? buttonClassLoading : buttonClass}
          onClick={() => onProcessScenes(chapterId, { generateImages: false, generateVideos: true })}
          aria-label="生成场景视频"
          disabled={!!loading.processScenes}
        >
          {loading.processScenes ? (
            <>
              <svg className="animate-spin -ml-1 mr-2 h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              生成中...
            </>
          ) : '生成场景视频'}
        </button>
      );
    }

    // 重置按钮：处理中状态显示
    if (isSelected && isProcessing && !hasFinalVideo && !hasError) {
      buttons.push(
        <button
          key="reset"
          className={loading.resetChapter ? buttonClassLoading : buttonClass}
          onClick={() => onResetChapter(chapterId)}
          aria-label="重置"
          disabled={!!loading.resetChapter}
        >
          {loading.resetChapter ? (
            <>
              <svg className="animate-spin -ml-1 mr-2 h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              重置中...
            </>
          ) : '重置'}
        </button>
      );
    }

    // 重新生成音频按钮：仅在完成后显示
    if (isSelected && !isProcessing && hasFinalVideo) {
      buttons.push(
        <button
          key="regenerate-audio"
          className={regeneratingAudio ? buttonClassLoading : buttonClass}
          onClick={() => onRegenerateAudio(chapterId)}
          aria-label="重新生成音频"
          disabled={regeneratingAudio}
        >
          {regeneratingAudio ? (
            <>
              <svg className="animate-spin -ml-1 mr-2 h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              生成中...
            </>
          ) : '重新生成音频'}
        </button>
      );
    }

    // 渲染最终视频按钮：始终显示
    if (isSelected && !isProcessing && onRenderFinalVideo) {
      buttons.push(
        <button
          key="render-final"
          className={loading.renderFinalVideo ? buttonClassLoading : buttonClass}
          onClick={() => onRenderFinalVideo(chapterId)}
          aria-label="渲染最终视频"
          disabled={!!loading.renderFinalVideo}
        >
          {loading.renderFinalVideo ? (
            <>
              <svg className="animate-spin -ml-1 mr-2 h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              渲染中...
            </>
          ) : '渲染最终视频'}
        </button>
      );
    }

    return buttons;
  };

  return (
    <div className="flex flex-wrap gap-2 mt-3">
      {getVisibleButtons()}
    </div>
  );
}
