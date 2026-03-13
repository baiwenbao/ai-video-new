'use client';

import { useState } from 'react';
import type { Scene as DomainScene } from '@/types/domain/scene';
import { SceneShotsViewer } from './SceneShotsViewer';
import { ShotImageVideoGenerator } from '../ShotImageVideoGenerator';

// 使用 Domain Scene 类型
export type Scene = DomainScene & {
  visualPrompt: string;
  audioSceneIndex?: number;

  assets?: {
    imageUrl?: string;
    videoUrl?: string;
  };
};

export interface SceneCardProps {
  scene: Scene;
  images: string[];
  videoUrl?: string;
  onSelectScene: () => void;
  onRegenerateImage: () => Promise<void>;
  onDeleteImage: (imgIndex: number) => void;
  onRegenerateVideo?: () => Promise<void>;
  onPreview?: () => void;
  onEditPrompt?: () => void;
  onSceneUpdate?: (updatedScene: Scene) => void; // 新增：更新场景的回调
  projectId?: string; // 新增：项目ID
  chapterId?: string; // 新增：章节ID
  disabled?: boolean;
  regeneratingImage?: boolean;
  regeneratingVideo?: boolean;
}

export function SceneCard({
  scene,
  images,
  videoUrl,
  onSelectScene,
  onRegenerateImage,
  onDeleteImage,
  onRegenerateVideo,
  onPreview,
  onEditPrompt,
  onSceneUpdate,
  projectId,
  chapterId,
  disabled,
  regeneratingImage,
  regeneratingVideo,
}: SceneCardProps) {
  const [showShotsViewer, setShowShotsViewer] = useState(false);
  const [showShotGenerator, setShowShotGenerator] = useState(false); // 新增：控制 ShotImageVideoGenerator 模态框
  const [currentImageIndex, setCurrentImageIndex] = useState(0); // v8.0.0: 当前显示的镜头图片索引

  const hasImage = images.length > 0;
  const hasVideo = !!videoUrl;

  // v8.0.0: 检查 shots[0].visual.videoPrompt
  const hasVideoPrompt = !!scene.shots?.[currentImageIndex]?.visual.videoPrompt;

  // 生成视频前校验：如果没有视频提示词，显示提示
  const handleRegenerateVideo = () => {
    if (!hasVideoPrompt && onRegenerateVideo) {
      alert('所选镜头缺少视频提示词，请重新解析章节或手动补充。');
      return;
    }
    onRegenerateVideo?.();
  };

  // 新增：处理场景更新
  const handleSceneUpdate = async (updatedScene: DomainScene) => {
    try {
      // 调用 API 更新场景
      const response = await fetch('/api/scenes/update', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          projectId,
          chapterId,
          sceneId: scene.id,
          updatedScene,
        }),
      });

      const result = await response.json();

      if (result.success) {
        if (onSceneUpdate) {
          onSceneUpdate({ ...scene, ...result.data.scene });
        }
        // 关闭模态框
        setShowShotGenerator(false);
      } else {
        console.error('更新场景失败:', result.error);
        alert(`更新场景失败: ${result.error}`);
      }
    } catch (error) {
      console.error('更新场景时发生错误:', error);
      alert('更新场景时发生错误');
    }
  };

  return (
    <div className="bg-[var(--bg-card)] border border-[var(--border-subtle)] rounded-xl overflow-hidden w-[280px] flex flex-col transition-all hover:shadow-lg">
      <div
        onClick={onSelectScene}
        className="cursor-pointer h-[157px] bg-[var(--bg-tertiary)] flex items-center justify-center relative overflow-hidden group"
      >
        {hasImage ? (
          <div className="absolute inset-0">
            <img
              src={images[currentImageIndex]}
              alt={`Scene ${currentImageIndex + 1}`}
              className="w-full h-full object-cover"
              onClick={(e) => {
                e.stopPropagation();
                onPreview?.();
              }}
              style={{ cursor: 'pointer' }}
              title="点击预览"
            />
            <button
              onClick={(e) => {
                e.stopPropagation();
                onDeleteImage(currentImageIndex);
              }}
              className="absolute top-2 right-2 w-7 h-7 bg-black/60 text-white border-none rounded-full flex items-center justify-center text-lg leading-none cursor-pointer transition-colors opacity-0 group-hover:opacity-100 hover:bg-[rgba(255,69,58,0.9)]"
              title="删除图片"
            >
              ×
            </button>

            {/* v8.0.0: 底部镜头导航 */}
            {images.length > 1 && (
              <div className="absolute bottom-2 left-0 right-0 flex justify-center gap-1.5 px-2">
                {images.map((_, idx) => (
                  <div
                    key={idx}
                    className={`h-1.5 rounded-full transition-all ${idx === currentImageIndex ? 'w-4 bg-[var(--accent-primary)]' : 'w-1.5 bg-white/50'}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      setCurrentImageIndex(idx);
                    }}
                  />
                ))}
              </div>
            )}

            {/* v8.0.0: 镜头切换按钮 */}
            {images.length > 1 && (
              <>
                <button
                  className="absolute left-1 top-1/2 -translate-y-1/2 w-6 h-6 bg-black/30 text-white rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 hover:bg-black/60 transition-all"
                  onClick={(e) => {
                    e.stopPropagation();
                    setCurrentImageIndex((prev) => (prev > 0 ? prev - 1 : images.length - 1));
                  }}
                >
                  ‹
                </button>
                <button
                  className="absolute right-1 top-1/2 -translate-y-1/2 w-6 h-6 bg-black/30 text-white rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 hover:bg-black/60 transition-all"
                  onClick={(e) => {
                    e.stopPropagation();
                    setCurrentImageIndex((prev) => (prev < images.length - 1 ? prev + 1 : 0));
                  }}
                >
                  ›
                </button>
              </>
            )}
          </div>
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center text-[var(--text-muted)] gap-2">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
              <circle cx="8.5" cy="8.5" r="1.5"></circle>
              <polyline points="21 15 16 10 5 21"></polyline>
            </svg>
            <span className="text-xs">无图片</span>
          </div>
        )}

        {hasVideo && (
          <div className="absolute bottom-2 right-2 w-7 h-7 bg-black/70 rounded-full flex items-center justify-center text-white">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
              <path d="M8 5v14l11-7z" />
            </svg>
          </div>
        )}

        {/* v8.0.0: 显示当前镜头索引 */}
        {scene.shots && scene.shots.length > 1 && (
          <div className="absolute top-2 left-2 bg-black/60 text-white text-[10px] px-2 py-0.5 rounded-full backdrop-blur-sm">
            镜头 {currentImageIndex + 1}/{scene.shots.length}
          </div>
        )}
      </div>

      <div className="px-3 py-2.5 border-t border-[var(--border-subtle)] border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)] min-h-[44px] flex items-center">
        <span className="text-[11px] text-[var(--text-muted)] font-medium line-clamp-2 leading-tight" title={scene.shots?.[currentImageIndex]?.visual.prompt || '场景提示...'}>
          {scene.shots?.[currentImageIndex]?.visual.prompt?.slice(0, 80) || '场景提示...'}
        </span>
      </div>

      <div className="px-3 py-2.5 flex items-center gap-2 flex-wrap bg-[var(--bg-card)]">
        {onPreview && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onPreview();
            }}
            disabled={!hasImage}
            className="w-8 h-8 bg-[var(--bg-tertiary)] border border-[var(--border-subtle)] rounded-lg flex items-center justify-center text-[var(--text-primary)] cursor-pointer transition-all hover:bg-[var(--bg-secondary)] hover:border-[var(--border-hover)] disabled:opacity-40 disabled:cursor-not-allowed"
            title="预览"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
              <circle cx="12" cy="12" r="3" />
            </svg>
          </button>
        )}

        {onEditPrompt && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onEditPrompt();
            }}
            className="w-8 h-8 bg-[var(--bg-tertiary)] border border-[var(--border-subtle)] rounded-lg flex items-center justify-center text-[var(--text-primary)] cursor-pointer transition-all hover:bg-[var(--bg-secondary)] hover:border-[var(--border-hover)]"
            title="编辑提示词"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
            </svg>
          </button>
        )}

        {/* v8.0.0: 添加镜头详情查看按钮 */}
        {scene.shots && scene.shots.length > 0 && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              setShowShotsViewer(true);
            }}
            className="w-8 h-8 bg-[var(--bg-tertiary)] border border-[var(--border-subtle)] rounded-lg flex items-center justify-center text-[var(--text-primary)] cursor-pointer transition-all hover:bg-[var(--bg-secondary)] hover:border-[var(--border-hover)]"
            title="查看镜头详情"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
              <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
            </svg>
          </button>
        )}

        {/* 新增：镜头级别图片/视频生成按钮 */}
        {scene.shots && scene.shots.length > 0 && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              setShowShotGenerator(true);
            }}
            className="w-8 h-8 bg-[var(--bg-tertiary)] border border-[var(--border-subtle)] rounded-lg flex items-center justify-center text-[var(--text-primary)] cursor-pointer transition-all hover:bg-[var(--bg-secondary)] hover:border-[var(--border-hover)]"
            title="镜头级别图片/视频生成"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
            </svg>
          </button>
        )}

        {!hasImage || regeneratingImage ? (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onRegenerateImage();
            }}
            disabled={disabled || regeneratingImage}
            className="flex-1 min-w-[80px] px-3 py-1.5 text-xs font-semibold rounded-lg border-none cursor-pointer transition-all text-center bg-[var(--accent-primary)] text-[#0a0a0b] hover:shadow-[0_0_15px_rgba(var(--accent-primary-rgb),0.3)] disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {regeneratingImage ? '生成中...' : '生成全景图片'}
          </button>
        ) : (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onRegenerateImage();
            }}
            disabled={disabled || regeneratingImage}
            className="flex-1 min-w-[80px] px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer transition-all text-center bg-[var(--bg-tertiary)] text-[var(--text-primary)] border border-[var(--border-subtle)] hover:bg-[var(--bg-secondary)] hover:border-[var(--border-hover)] disabled:opacity-40 disabled:cursor-not-allowed"
          >
            重放图片
          </button>
        )}

        {onRegenerateVideo && (
          !hasVideo || regeneratingVideo ? (
            <button
              onClick={(e) => {
                e.stopPropagation();
                handleRegenerateVideo();
              }}
              disabled={disabled || !hasImage || regeneratingVideo}
              className="flex-1 min-w-[80px] px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer transition-all text-center bg-[var(--bg-tertiary)] text-[var(--text-primary)] border border-[var(--border-subtle)] hover:bg-[var(--bg-secondary)] hover:border-[var(--border-hover)] disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {regeneratingVideo ? '生成中...' : '生成全景视频'}
            </button>
          ) : (
            <button
              onClick={(e) => {
                e.stopPropagation();
                handleRegenerateVideo();
              }}
              disabled={disabled || regeneratingVideo}
              className="flex-1 min-w-[80px] px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer transition-all text-center bg-[var(--bg-tertiary)] text-[var(--text-primary)] border border-[var(--border-subtle)] hover:bg-[var(--bg-secondary)] hover:border-[var(--border-hover)] disabled:opacity-40 disabled:cursor-not-allowed"
            >
              重榜视频
            </button>
          )
        )}
      </div>


      {/* v8.0.0: 镜头详情查看器 */}
      <SceneShotsViewer
        scene={scene}
        isOpen={showShotsViewer}
        onClose={() => setShowShotsViewer(false)}
      />

      {/* 新增：镜头级别图片/视频生成器 */}
      {showShotGenerator && scene.shots && scene.shots.length > 0 && projectId && chapterId && (
        <div className="fixed inset-0 bg-black/85 flex items-center justify-center z-[9999] p-4 animate-in fade-in duration-200">
          <div
            className="relative max-w-4xl w-full max-h-[90vh] bg-[var(--bg-card)] rounded-2xl border border-[var(--border-subtle)] overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className="absolute top-3 right-3 w-10 h-10 bg-[var(--bg-tertiary)] border border-[var(--border-subtle)] rounded-full text-[var(--text-primary)] text-[1.75rem] leading-none cursor-pointer flex items-center justify-center transition-all duration-200 z-10 hover:bg-[var(--bg-secondary)] hover:border-[var(--border-active)]"
              onClick={() => setShowShotGenerator(false)}
            >
              ×
            </button>

            <div className="p-6 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]">
              <h2 className="m-0 text-xl font-bold text-[var(--text-primary)]">
                镜头级别图片/视频生成 - 场景 {scene.order}
              </h2>
              <p className="m-0 mt-1 text-[var(--text-secondary)]">
                共 {scene.shots.length} 个镜头
              </p>
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              <ShotImageVideoGenerator
                scene={scene}
                projectId={projectId}
                chapterId={chapterId}
                onSceneUpdate={handleSceneUpdate}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
