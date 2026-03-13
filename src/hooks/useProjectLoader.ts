'use client';

import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import type { RootState, Dispatch } from '@/lib/rematch';

export function useProjectLoader(projectId: string) {
  const dispatch = useDispatch<Dispatch>();
  const project = useSelector((state: RootState) => state.project.currentProject);

  // 加载项目
  useEffect(() => {
    if (projectId) {
      dispatch.project.fetchProject(projectId);
    }
  }, [projectId, dispatch]);

  // 状态变更处理
  useEffect(() => {
    if (project?.status === 'completed' || project?.status === 'error') {
      dispatch.ui.resetGeneration();
    }
  }, [project?.status, dispatch]);

  return {
    project,
  };
}
