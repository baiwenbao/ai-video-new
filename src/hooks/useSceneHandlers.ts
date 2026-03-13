import { useCallback } from 'react';
import { useDispatch } from 'react-redux';
import { axiosInstance, type ApiResponse } from '@/lib/utils/axios';
import { useToast } from '@/components/ui/Toast';
import type { Dispatch } from '@/lib/rematch';

interface SceneRegenerationData {
  sceneId: string;
  [key: string]: unknown; // 允许其他字段
}

interface EnvironmentOperationData {
  message?: string;
  [key: string]: unknown; // 允许其他字段
}

export function useSceneHandlers(projectId: string) {
  const dispatch = useDispatch<Dispatch>();
  const { toast } = useToast();

  const handleRegenerateSceneImage = useCallback(async (sceneProjectId: string, sceneId: string) => {
    const response = await axiosInstance.post<ApiResponse<SceneRegenerationData>>(`/scenes/${sceneId}/regenerate`,
      { projectId: sceneProjectId, type: 'image' },
      { headers: { 'Content-Type': 'application/json' } }
    );
    if (!response.data.success) {
      toast('error', response.data.error || '重新生成图片失败');
    } else {
      await dispatch.project.fetchProject(sceneProjectId);
    }
  }, [dispatch, toast]);

  const handleRegenerateSceneVideo = useCallback(async (sceneProjectId: string, sceneId: string) => {
    const response = await axiosInstance.post<ApiResponse<SceneRegenerationData>>(`/scenes/${sceneId}/regenerate`,
      { projectId: sceneProjectId, type: 'video' },
      { headers: { 'Content-Type': 'application/json' } }
    );
    if (!response.data.success) {
      toast('error', response.data.error || '重新生成视频失败');
    } else {
      toast('info', '视频已在后台生成中，请稍后刷新查看结果');
    }
  }, [dispatch, toast]);

  const handleUpdateSceneEnvironment = useCallback(async (sceneId: string, envId: string) => {
    const response = await axiosInstance.patch<ApiResponse<EnvironmentOperationData>>(`/scenes/${sceneId}`,
      { sceneEnvironmentId: envId || undefined },
      { headers: { 'Content-Type': 'application/json' } }
    );
    if (!response.data.success) {
      toast('error', response.data.error || '更新场景环境失败');
    } else {
      await dispatch.project.fetchProject(projectId);
    }
  }, [dispatch, projectId, toast]);

  const handleAddSceneEnvironment = useCallback(async (name: string, description: string, referenceImageUrl: string) => {
    if (!projectId) return;
    const response = await axiosInstance.post<ApiResponse<EnvironmentOperationData>>(`/projects/${projectId}/scene-environments`,
      { name, description, referenceImageUrl },
      { headers: { 'Content-Type': 'application/json' } }
    );
    if (!response.data.success) {
      toast('error', response.data.error || '添加场景环境失败');
    } else {
      await dispatch.project.fetchProject(projectId);
    }
  }, [dispatch, projectId, toast]);

  // v8.0.0: 处理单个镜头的生成
  const handleProcessShot = useCallback(async (chapterId: string, sceneId: string, shotIndex: number, type: 'image' | 'video', referExistingImage?: boolean) => {
    if (!projectId) return;
    const response = await axiosInstance.post<ApiResponse<any>>('/shots/process', {
      projectId,
      chapterId,
      sceneId,
      shotIndex,
      type,
      referExistingImage // 新增：是否参考现有图片（图生图）
    });

    if (!response.data.success) {
      toast('error', response.data.error || `生成镜头${type === 'image' ? '图片' : '视频'}失败`);
      throw new Error(response.data.error);
    } else {
      await dispatch.project.fetchProject(projectId);
      toast('success', `镜头${type === 'image' ? '图片' : '视频'}生成成功`);
    }
  }, [dispatch, projectId, toast]);

  return {
    handleRegenerateSceneImage,
    handleRegenerateSceneVideo,
    handleUpdateSceneEnvironment,
    handleAddSceneEnvironment,
    handleProcessShot,
  };
}