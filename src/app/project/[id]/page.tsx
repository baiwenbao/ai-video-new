'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { useDispatch, useSelector } from 'react-redux';
import type { RootState, Dispatch } from '@/lib/rematch';
import type { CharacterPreviewData } from '@/hooks/useCharacterHandlers';

import { useStreamProcessor, type GlobalStreamData } from '@/hooks/useStreamProcessor';
import { useProjectHandlers } from '@/hooks/useProjectHandlers';
import { useCharacterHandlers } from '@/hooks/useCharacterHandlers';

import {
  ProjectInfoSection,
  CharacterLibrarySection,
  SceneEnvironmentSection,
  ChapterListSection,
} from '@/components/project';

import { EditorHeader } from '@/components/project/editor/EditorHeader';
import { GeneratorProgress } from '@/components/project/editor/GeneratorProgress';
import { EmptyEditorState } from '@/components/project/editor/EmptyEditorState';
import { EmptyErrorState } from '@/components/project/editor/EmptyErrorState';

import { getStatusStyle } from '@/components/project/StatusBadge';
import { ImagePreview } from '@/components/project/ImagePreview';

export default function ProjectEditorPage() {
  const params = useParams();
  const projectId = params.id as string;

  const project = useSelector((state: RootState) => state.project.currentProject);
  const error = useSelector((state: RootState) => state.project.error);
  const loading = useSelector((state: RootState) => state.loading.models.project);

  const { isGenerating, generationProgress, generationStep, regeneratingEnvironmentId } = useSelector(
    (state: RootState) => state.ui
  );

  const dispatch = useDispatch<Dispatch>();
  useEffect(() => {
    if (!projectId) {
      console.error('[ProjectEditorPage] No projectId provided');
      return;
    }
    dispatch.project.fetchProject(projectId);
    return () => {
      dispatch.project.setCurrentProject(null);
      dispatch.project.setError(null);
    };
  }, [projectId, dispatch]);

  const [selectedChapterIndex, setSelectedChapterIndex] = useState(0);
  const [previewCharacter, setPreviewCharacter] = useState<CharacterPreviewData | null>(null);
  const [regeneratingImage, setRegeneratingImage] = useState<string | null>(null);
  const [regeneratingVoice, setRegeneratingVoice] = useState<string | null>(null);
  const [regeneratingPrompt, setRegeneratingPrompt] = useState<string | null>(null);

  const globalStreamData: GlobalStreamData | null = null;
  useStreamProcessor(globalStreamData, projectId, () => {});

  const displayProject = project;
  const { handleDelete } = useProjectHandlers();

  const {
    handleRegenerateCharacter,
    handleRegenerateVoice,
    handleRegeneratePrompt,
    handleAddCharacter,
  } = useCharacterHandlers(
    projectId,
    setRegeneratingImage,
    setRegeneratingVoice,
    setRegeneratingPrompt,
    setPreviewCharacter
  );

  if (loading && !displayProject) {
    return <EmptyEditorState />;
  }
  if (error && !displayProject) {
    return <EmptyErrorState error={error} />;
  }
  if (!displayProject) return null;

  const statusStyle = getStatusStyle(displayProject.status);
  const chapters = displayProject.chapters || [];
  const selectedChapterId = selectedChapterIndex < 0 || selectedChapterIndex >= chapters.length
    ? null
    : (chapters[selectedChapterIndex]?.id ?? null);

  const handleRegenerateEnvironment = async (envId: string) => {
    dispatch.ui.setRegeneratingEnvironmentId(envId);
    try {
      const result = await dispatch.project.regenerateEnvironment({ projectId, envId }) as { success: boolean; error?: string };
      if (!result.success) {
        dispatch.ui.addNotification({
          type: 'error',
          message: result.error || '重新生成环境图片失败',
        });
      } else {
        dispatch.ui.addNotification({
          type: 'success',
          message: '环境图片重新生成成功',
        });
      }
    } catch (err) {
      console.error('重新生成环境图片失败:', err);
      dispatch.ui.addNotification({
        type: 'error',
        message: '重新生成环境图片失败',
      });
    } finally {
      dispatch.ui.setRegeneratingEnvironmentId(null);
    }
  };

  return (
    <main className="min-h-screen bg-[var(--gradient-hero)] p-8">
      <div className="max-w-[900px] mx-auto">
        <EditorHeader
          projectName={displayProject.name}
          statusStyle={statusStyle}
          onDelete={handleDelete}
        />
        {isGenerating && (
          <GeneratorProgress step={generationStep} progress={generationProgress} />
        )}
        {error && <div className="mb-4 px-4 py-4 bg-[var(--error-bg)] text-[var(--error)] rounded-xl border border-[var(--error-border)]">{error}</div>}
        <div className="flex flex-col gap-6">
          <ProjectInfoSection project={displayProject} />
          <CharacterLibrarySection
            characters={displayProject.characterLibrary}
            chapters={displayProject.chapters}
            projectId={projectId}
            regeneratingImage={regeneratingImage}
            regeneratingVoice={regeneratingVoice}
            regeneratingPrompt={regeneratingPrompt}
            onRegenerateImage={handleRegenerateCharacter}
            onRegenerateVoice={handleRegenerateVoice}
            onPreviewCharacter={setPreviewCharacter}
            onRegeneratePrompt={handleRegeneratePrompt}
            onAddCharacter={handleAddCharacter}
          />
          <SceneEnvironmentSection
            environments={displayProject.sceneEnvironmentLibrary || []}
            onAddEnvironment={async () => {}}
            onRegenerateEnvironment={handleRegenerateEnvironment}
            regeneratingId={regeneratingEnvironmentId}
          />
          <ChapterListSection
            chapters={chapters}
            toggleChapter={(id) => {
              const idx = chapters.findIndex(c => c.id === id);
              if (idx >= 0) setSelectedChapterIndex(idx);
            }}
            selectedChapterId={selectedChapterId}
          />
          {previewCharacter && (
            <ImagePreview
              name={previewCharacter.name}
              referenceImageUrl={previewCharacter.referenceImageUrl}
              basePrompt={previewCharacter.basePrompt}
              onClose={() => setPreviewCharacter(null)}
            />
          )}
        </div>
      </div>
    </main>
  );
}
