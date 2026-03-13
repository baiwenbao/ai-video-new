'use client';

import { useState, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { ChapterCard } from './chapter-list/ChapterCard';
import { EditSceneShotsModal } from './EditSceneShotsModal';
import type { RootState, Dispatch } from '@/lib/rematch';
import type { Chapter as DomainChapter } from '@/types/domain/chapter';
import { useSceneHandlers } from '@/hooks/useSceneHandlers';
import { useRenderHandler } from '@/hooks/useRenderHandler';
import { useToast } from '@/components/ui/Toast';

export interface ChapterListSectionProps {
  chapters: DomainChapter[];
  toggleChapter: (id: string) => void;
  selectedChapterId: string | null;
}

export function ChapterListSection({
  chapters,
  toggleChapter,
  selectedChapterId,
}: ChapterListSectionProps) {
  const dispatch = useDispatch<Dispatch>();
  const project = useSelector((state: RootState) => state.project);
  const parseProgress = project.parseProgress;
  const loading = useSelector((state: RootState) => state.loading);
  const [regeneratingAudio, setRegeneratingAudio] = useState<string | null>(null);
  const [regeneratingSceneImage, setRegeneratingSceneImage] = useState<string | null>(null);
  const [regeneratingSceneVideo, setRegeneratingSceneVideo] = useState<string | null>(null);
  const [previewScene, setPreviewScene] = useState<{ chapterId: string; sceneId: string; imageUrl?: string; videoUrl?: string; prompt?: string } | null>(null);
  const [editingScene, setEditingScene] = useState<{ chapterId: string; sceneId: string; sceneData: any } | null>(null);

  // ESC 键关闭预览
  useEffect(() => {
    if (!previewScene) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPreviewScene(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    document.body.style.overflow = 'hidden';

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'unset';
    };
  }, [previewScene]);

  const projectId = project.currentProject?.id;
  const { toast } = useToast();
  const sceneHandlers = useSceneHandlers(projectId || '');
  const renderHandler = useRenderHandler(projectId || '');

  const handleParseChapter = async (chapterId: string) => {
    if (projectId) await dispatch.project.parseChapter({ chapterId, projectId });
  };

  const handleGenerateCharacters = async (chapterId: string) => {
    if (projectId) await dispatch.project.generateCharacters({ chapterId, projectId });
  };

  const handleGenerateAudio = async (chapterId: string) => {
    if (projectId) await dispatch.project.generateAudio({ chapterId, projectId });
  };

  const handleProcessScenes = async (chapterId: string, options?: { generateImages?: boolean; generateVideos?: boolean }) => {
    if (projectId) await dispatch.project.processScenes({ chapterId, projectId, options });
  };

  const handleResetChapter = async (chapterId: string) => {
    if (projectId) await dispatch.project.resetChapter({ chapterId, projectId });
  };

  const handleRegenerateAudio = async (chapterId: string) => {
    setRegeneratingAudio(chapterId);
    if (projectId) await dispatch.project.regenerateAudio({ chapterId });
    setRegeneratingAudio(null);
  };

  const handleRenderFinalVideo = async (chapterId: string) => {
    if (!projectId) return;
    try {
      await renderHandler.handleRenderFinalVideo(chapterId);
      toast('success', '章节视频已渲染完成');
    } catch (error) {
      console.error('渲染最终视频失败:', error);
    }
  };

  const handleRegenerateSceneImage = async (chapterId: string, sceneId: string) => {
    if (!projectId) return;
    const key = `${chapterId}-${sceneId}`;
    setRegeneratingSceneImage(key);
    try {
      await sceneHandlers.handleRegenerateSceneImage(projectId, sceneId);
      toast('success', '场景图片已重新生成');
    } catch (error) {
      console.error('重新生成场景图片失败:', error);
    } finally {
      setRegeneratingSceneImage(null);
    }
  };

  const handleRegenerateSceneVideo = async (chapterId: string, sceneId: string) => {
    if (!projectId) return;
    const key = `${chapterId}-${sceneId}`;
    setRegeneratingSceneVideo(key);
    try {
      await sceneHandlers.handleRegenerateSceneVideo(projectId, sceneId);
      toast('success', '场景视频已重新生成');
    } catch (error) {
      console.error('重新生成场景视频失败:', error);
    } finally {
      setRegeneratingSceneVideo(null);
    }
  };

  // @ts-ignore
  const handleDeleteSceneImage = async (_chapterId: string, _sceneId: string, _imgIndex: number) => {
    if (!projectId) return;
    // TODO: 实现删除图片的 API
    toast('info', '删除图片功能开发中');
  };

  const handlePreviewScene = (chapterId: string, sceneId: string, imageUrl?: string, videoUrl?: string, prompt?: string) => {
    // 如果没有传入具体资源，则尝试按原有逻辑从场景中获取第一个内容
    if (!imageUrl && !videoUrl) {
      const chapter = chapters.find(c => c.id === chapterId);
      const scene = chapter?.scenes?.find(s => s.id === sceneId);
      imageUrl = scene?.assets?.imageUrl || scene?.assets?.imagePath;
      if (!imageUrl && scene?.shots && scene.shots.length > 0) {
        const firstImageShot = scene.shots.find(s => s.assets?.imageUrl || s.assets?.imagePath);
        if (firstImageShot) {
          imageUrl = firstImageShot.assets?.imageUrl || firstImageShot.assets?.imagePath;
        }
      }

      videoUrl = scene?.assets?.videoUrl || scene?.assets?.videoPath;
      if (!videoUrl && scene?.shots && scene.shots.length > 0) {
        const firstVideoShot = scene.shots.find(s => s.assets?.videoUrl || s.assets?.videoPath);
        if (firstVideoShot) {
          videoUrl = firstVideoShot.assets?.videoUrl || firstVideoShot.assets?.videoPath;
        }
      }
      prompt = scene?.shots?.[0]?.visual.prompt;
    }

    // 分镜图预览使用 videoUrl 作为主内容（如果有视频）
    setPreviewScene({ chapterId, sceneId, imageUrl, videoUrl, prompt });
  };

  const handleEditScenePrompt = async (chapterId: string, sceneId: string) => {
    const chapter = chapters.find(c => c.id === chapterId);
    const scene = chapter?.scenes?.find(s => s.id === sceneId);

    if (scene) {
      setEditingScene({ chapterId, sceneId, sceneData: scene });
    }
  };

  const handleSaveEditedScene = async (updatedScene: any) => {
    if (!projectId || !editingScene) return;

    try {
      // TODO: 调用 API 更新场景数据
      console.log('保存更新的场景:', updatedScene);
      toast('success', '场景已更新');
      setEditingScene(null);
    } catch (error) {
      console.error('更新场景失败:', error);
      toast('error', '更新场景失败');
    }
  };

  const handleUpdateScene = async (chapterId: string, updatedScene: any) => {
    if (!projectId) return;

    try {
      const response = await fetch('/api/scenes/update', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          projectId,
          chapterId,
          sceneId: updatedScene.id,
          updatedScene,
        }),
      });

      const result = await response.json();

      if (result.success) {
        toast('success', '场景已更新');

        // 更新 Redux store 中的数据
        await dispatch.project.fetchProject(projectId);
      } else {
        throw new Error(result.error || '更新失败');
      }
    } catch (error) {
      console.error('更新场景失败:', error);
      toast('error', `更新场景失败: ${(error as Error).message}`);
    }
  };

  // v8.0.0: 将 shot 处理函数通过 hack 方式挂载到 update 函数上或者后续考虑重构 props
  (handleUpdateScene as any).handleProcessShot = async (chapterId: string, sceneId: string, shotIndex: number, type: 'image' | 'video') => {
    try {
      await sceneHandlers.handleProcessShot(chapterId, sceneId, shotIndex, type);
    } catch (err) {
      console.error('处理镜头失败:', err);
    }
  };

  const getChapterState = (chapterId: string) => {
    const effects = loading?.effects?.project || {};

    return {
      isSelected: selectedChapterId === chapterId,
      // isProcessing: 当有任何章节正在处理时为 true（通过 loading 状态判断）
      isProcessing: !!effects.parseChapter ||
        !!effects.generateCharacters ||
        !!effects.generateAudio ||
        !!effects.processScenes,
      // 详细的 loading 状态，用于按钮的 loading 效果
      loading: {
        parseChapter: !!effects.parseChapter,
        generateCharacters: !!effects.generateCharacters,
        generateAudio: !!effects.generateAudio,
        processScenes: !!effects.processScenes,
        resetChapter: !!effects.resetChapter,
        renderFinalVideo: !!effects.renderFinalVideo,
      },
    };
  };

  return (
    <>
      <div className="flex flex-col gap-0">
        {chapters.map(chapter => {
          const { isSelected, isProcessing, loading } = getChapterState(chapter.id);
          return (
            <ChapterCard
              key={chapter.id}
              chapter={chapter}
              isSelected={isSelected}
              isProcessing={isProcessing}
              regeneratingAudio={regeneratingAudio}
              onToggle={() => toggleChapter(chapter.id)}
              onGenerateCharacters={handleGenerateCharacters}
              onGenerateAudio={handleGenerateAudio}
              onProcessScenes={handleProcessScenes}
              onResetChapter={handleResetChapter}
              onRegenerateAudio={handleRegenerateAudio}
              onRegenerateSceneImage={handleRegenerateSceneImage}
              onRegenerateSceneVideo={handleRegenerateSceneVideo}
              onPreviewScene={handlePreviewScene}
              onEditScenePrompt={handleEditScenePrompt}
              onUpdateScene={handleUpdateScene}
              regeneratingSceneImage={regeneratingSceneImage}
              regeneratingSceneVideo={regeneratingSceneVideo}
              onParseChapter={handleParseChapter}
              onRenderFinalVideo={handleRenderFinalVideo}
              loading={loading}
              parseProgress={parseProgress}
            />
          );
        })}
      </div>

      {previewScene && (
        <div className="fixed inset-0 bg-black/85 flex items-center justify-center z-[9999] p-4 animate-in fade-in duration-200" onClick={() => setPreviewScene(null)}>
          <div className="relative max-w-[90vw] max-h-[90vh] bg-[var(--bg-card)] rounded-2xl border border-[var(--border-subtle)] overflow-hidden flex flex-col" onClick={(e) => e.stopPropagation()}>
            <button className="absolute top-3 right-3 w-10 h-10 bg-[var(--bg-tertiary)] border border-[var(--border-subtle)] rounded-full text-[var(--text-primary)] text-[1.75rem] leading-none cursor-pointer flex items-center justify-center transition-all duration-200 z-10 hover:bg-[var(--bg-secondary)] hover:border-[var(--border-active)]" onClick={() => setPreviewScene(null)}>×</button>

            <div className="flex items-center justify-center bg-[var(--bg-secondary)] h-[60vh] overflow-hidden">
              {previewScene.videoUrl ? (
                <video
                  src={previewScene.videoUrl}
                  controls
                  className="max-w-full max-h-full"
                  autoPlay
                  loop
                />
              ) : previewScene.imageUrl ? (
                <img
                  src={previewScene.imageUrl}
                  alt="场景预览"
                  className="max-w-full max-h-full object-contain"
                />
              ) : (
                <div className="text-[var(--text-muted)] text-base">暂无预览内容</div>
              )}
            </div>

            <div className="px-6 py-5 border-t border-[var(--border-subtle)] bg-[var(--bg-card)]">
              <h2 className="m-0 mb-3 text-[var(--text-primary)] text-[1.5rem]">
                场景 {previewScene.sceneId}
              </h2>
              {previewScene.prompt && (
                <div className="mb-3">
                  <h3 className="m-0 mb-2 text-[var(--text-secondary)] text-[0.85rem] font-medium uppercase tracking-wider">视觉描述</h3>
                  <p className="m-0 text-[var(--text-muted)] text-[0.9rem] leading-relaxed">{previewScene.prompt}</p>
                </div>
              )}
              <p className="mt-3 text-[var(--text-muted)] text-[0.85rem]">点击背景或按 ESC 关闭</p>
            </div>
          </div>
        </div>
      )}

      {/* 编辑场景镜头模态框 */}
      {editingScene && (
        <EditSceneShotsModal
          scene={editingScene.sceneData}
          isOpen={!!editingScene}
          onSave={handleSaveEditedScene}
          onCancel={() => setEditingScene(null)}
        />
      )}
    </>
  );
}
