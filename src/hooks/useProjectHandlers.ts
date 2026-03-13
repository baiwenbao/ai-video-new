'use client';

import { useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useDispatch, useSelector } from 'react-redux';
import type { RootState, Dispatch } from '@/lib/rematch';

export function useProjectHandlers() {
  const router = useRouter();
  const dispatch = useDispatch<Dispatch>();
  const project = useSelector((state: RootState) => state.project.currentProject);

  const handleDelete = useCallback(async () => {
    if (!project || !confirm('确定要删除这个项目吗？')) return;
    try {
      await dispatch.project.deleteProject(project.id);
      router.push('/');
    } catch (error) {
      console.error('Failed to delete project:', error);
    }
  }, [dispatch, project, router]);

  return {
    handleDelete,
  };
}
