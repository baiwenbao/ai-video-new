import { useCallback } from 'react';
import { useDispatch } from 'react-redux';
import { axiosInstance, type ApiResponse } from '@/lib/utils/axios';
import { useToast } from '@/components/ui/Toast';
import type { Dispatch } from '@/lib/rematch';

interface RenderFinalVideoData {
  videoPath: string;
  [key: string]: unknown;
}

export function useRenderHandler(projectId: string) {
  const dispatch = useDispatch<Dispatch>();
  const { toast } = useToast();

  const handleRenderFinalVideo = useCallback(async (chapterId: string) => {
    try {
      const response = await axiosInstance.post<ApiResponse<RenderFinalVideoData>>(
        `/render/${chapterId}?projectId=${projectId}`,
        {},
        { headers: { 'Content-Type': 'application/json' } }
      );

      if (!response.data.success) {
        toast('error', response.data.error || '渲染最终视频失败');
      } else {
        toast('success', '章节视频已渲染完成');
        // 刷新项目数据
        await dispatch.project.fetchProject(projectId);
      }

      return response.data;
    } catch (error) {
      console.error('渲染最终视频失败:', error);
      const message = error instanceof Error ? error.message : '渲染失败';
      toast('error', message);
      throw error;
    }
  }, [dispatch, projectId, toast]);

  return {
    handleRenderFinalVideo,
  };
}
