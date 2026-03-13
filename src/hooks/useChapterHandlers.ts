'use client';

import React, { useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import type { Dispatch, RootState } from '@/lib/rematch';

/**
 * 章节处理 Hooks（v7.0.0 - 基于字段检测的无状态设计）
 * 
 * 移除的处理函数：
 * - handleConfirmCharacters（改为字段检测）
 * - handleConfirmAudio（改为字段检测）
 * - handleConfirmScenes（改为字段检测）
 * - handleCalculateTimeline（自动执行）
 */
export function useChapterHandlers(
  setActiveChapterId: React.Dispatch<React.SetStateAction<string | null>>
) {
  const dispatch = useDispatch<Dispatch>();
  const projectId = useSelector((state: RootState) => state.project.currentProject?.id);

  const handleParseChapter = useCallback(async (chapterId: string) => {
    setActiveChapterId(chapterId);
    if (!projectId) return null;
    const result = await dispatch.project.parseChapter({ chapterId, projectId });
    if (!result) setActiveChapterId(null);
    return result;
  }, [dispatch, setActiveChapterId, projectId]);

  const handleGenerateCharacters = useCallback(async (chapterId: string) => {
    setActiveChapterId(chapterId);
    if (!projectId) return null;
    const result = await dispatch.project.generateCharacters({ chapterId, projectId });
    if (!result) setActiveChapterId(null);
    return result;
  }, [dispatch, setActiveChapterId, projectId]);

  const handleGenerateAudio = useCallback(async (chapterId: string) => {
    setActiveChapterId(chapterId);
    if (!projectId) return null;
    const result = await dispatch.project.generateAudio({ chapterId, projectId });
    if (!result) setActiveChapterId(null);
    return result;
  }, [dispatch, setActiveChapterId, projectId]);

  const handleProcessScenes = useCallback(async (
    chapterId: string,
    options?: { generateImages?: boolean; generateVideos?: boolean }
  ) => {
    setActiveChapterId(chapterId);
    if (!projectId) return null;
    const result = await dispatch.project.processScenes({ chapterId, projectId, options });
    if (!result) setActiveChapterId(null);
    return result;
  }, [dispatch, setActiveChapterId, projectId]);

  const handleResetChapter = useCallback(async (chapterId: string) => {
    setActiveChapterId(chapterId);
    if (!projectId) return null;
    const result = await dispatch.project.resetChapter({ chapterId, projectId });
    if (!result) setActiveChapterId(null);
    return result;
  }, [dispatch, setActiveChapterId, projectId]);

  const handleRegenerateAudio = useCallback(async (chapterId: string) => {
    return await dispatch.project.regenerateAudio({ chapterId });
  }, [dispatch]);

  return {
    handleParseChapter,
    handleGenerateCharacters,
    handleGenerateAudio,
    handleProcessScenes,
    handleResetChapter,
    handleRegenerateAudio,
  };
}
