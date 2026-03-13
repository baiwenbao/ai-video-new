'use client';

import React from 'react';
import { useCallback } from 'react';
import { useDispatch } from 'react-redux';
import { axiosInstance } from '@/lib/utils/axios';
import { useToast } from '@/components/ui/Toast';
import type { Dispatch } from '@/lib/rematch';

type SetStateFn<T> = React.Dispatch<React.SetStateAction<T>>;

export interface CharacterPreviewData {
  name: string;
  referenceImageUrl?: string;
  basePrompt?: string;
}

export function useCharacterHandlers(
  projectId: string,
  setRegeneratingImage: SetStateFn<string | null>,
  setRegeneratingVoice: SetStateFn<string | null>,
  setRegeneratingPrompt: SetStateFn<string | null>,
  setPreviewCharacter: SetStateFn<CharacterPreviewData | null>
) {
  const dispatch = useDispatch<Dispatch>();
  const { toast } = useToast();

  const handleRegenerateCharacter = useCallback(async (chapterId: string, charName: string) => {
    const key = `${chapterId}-${charName}`;
    setRegeneratingImage(key);
    const response = await axiosInstance.post(
      `/chapters/${chapterId}/characters/${encodeURIComponent(charName)}/regenerate?type=image`,
      { projectId }
    );
    const result = response.data as { success: boolean; data?: unknown; error?: string };

    if (!result.success) {
      toast('error', result.error || '重新生成角色失败');
    } else {
      dispatch.project.fetchProject(projectId);
    }
    setRegeneratingImage(null);
  }, [dispatch, projectId, setRegeneratingImage, toast]);

  const handleRegenerateVoice = useCallback(async (projId: string, charName: string) => {
    const key = `${projId}-${charName}`;
    setRegeneratingVoice(key);
    const response = await axiosInstance.post(
      `/chapters/dummy/characters/${encodeURIComponent(charName)}/regenerate?type=voice`,
      { projectId: projId }
    );
    const result = response.data as { success: boolean; data?: unknown; error?: string };

    if (!result.success) {
      toast('error', result.error || '重新生成音色失败');
    } else {
      dispatch.project.fetchProject(projId);
    }
    setRegeneratingVoice(null);
  }, [dispatch, setRegeneratingVoice, toast]);

  const handleRegeneratePrompt = useCallback(async (projId: string, charName: string) => {
    const key = `${projId}-${charName}`;
    setRegeneratingPrompt(key);
    const response = await axiosInstance.post(
      `/projects/${projId}/characters/${encodeURIComponent(charName)}/regenerate-prompt`,
      {}
    );
    const result = response.data as {
      success: boolean;
      data?: { oldPrompt?: string; newPrompt?: string };
      error?: string
    };

    if (!result.success) {
      toast('error', result.error || '重新生成提示词失败');
    } else {
      toast('success', `提示词已更新！\n\n旧提示词：${result.data?.oldPrompt?.substring(0, 50)}...\n新提示词：${result.data?.newPrompt?.substring(0, 50)}...`);
      dispatch.project.fetchProject(projId);
    }
    setRegeneratingPrompt(null);
  }, [dispatch, setRegeneratingPrompt, toast]);

  const handleAddCharacter = useCallback(async (data: { name: string; description?: string; type?: unknown; traits?: string }) => {
    if (!projectId) return;
    const response = await axiosInstance.post(
      `/projects/${projectId}/characters`,
      data
    );
    const result = response.data as { success: boolean; data?: unknown; error?: string };

    if (!result.success) {
      toast('error', result.error || '添加角色失败');
    } else {
      toast('success', `角色 "${data.name}" 已添加！`);
      dispatch.project.fetchProject(projectId);
    }
  }, [dispatch, projectId, toast]);

  return {
    handleRegenerateCharacter,
    handleRegenerateVoice,
    handleRegeneratePrompt,
    handleAddCharacter,
    setPreviewCharacter,
  };
}