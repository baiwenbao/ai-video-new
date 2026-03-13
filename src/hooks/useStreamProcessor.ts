'use client';

import React, { useEffect } from 'react';
import { useDispatch } from 'react-redux';
import type { Dispatch } from '@/lib/rematch';

export interface GlobalStreamData {
  status?: 'processing' | 'completed' | 'error';
  progress?: number;
  message?: string;
  error?: string;
}

type SetStateFn<T> = React.Dispatch<React.SetStateAction<T>>;

export function useStreamProcessor(
  globalStreamData: GlobalStreamData | null,
  projectId: string,
  setActiveTaskId: SetStateFn<string | null>
) {
  const dispatch = useDispatch<Dispatch>();

  useEffect(() => {
    if (globalStreamData) {
      const { status, progress, message } = globalStreamData;

      dispatch.ui.setGenerationProgress(progress ?? 0);

      if (status === 'completed') {
        dispatch.ui.setGenerating(false);
        dispatch.ui.setGenerationStep('生成完成！');
        setTimeout(() => dispatch.project.fetchProject(projectId), 500);
        setActiveTaskId(null);
      } else if (status === 'error') {
        dispatch.ui.setGenerating(false);
        dispatch.ui.addNotification({
          type: 'error',
          message: globalStreamData.error || '生成失败',
        });
        setActiveTaskId(null);
      } else {
        const steps = [
          { max: 20, step: '解析脚本...' },
          { max: 40, step: '拆分分镜...' },
          { max: 50, step: '生成角色库...' },
          { max: 55, step: '合成旁白...' },
          { max: 92, step: '生成图片和视频...' },
          { max: 98, step: '计算时间线...' },
          { max: 100, step: '最终合成...' },
        ];
        const currentStep = steps.find((s) => (progress ?? 0) <= s.max);
        dispatch.ui.setGenerationStep(message || currentStep?.step || '处理中...');
      }
    }
  }, [globalStreamData, dispatch, projectId, setActiveTaskId]);
}
