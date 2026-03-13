import { projectRepository } from '@/lib/db/repositories';
import type { ChapterProcessContext } from '../types';

/**
 * 获取项目和章节信息
 * @param projectId 项目 ID
 * @param chapterId 章节 ID
 * @returns 项目和章节上下文，如果未找到则返回 null
 */
export async function getProjectAndChapter(
  projectId: string,
  chapterId: string
): Promise<ChapterProcessContext | null> {
  // 使用 findWithChapters 获取项目和章节
  const project = await projectRepository.findWithChapters(projectId);
  if (!project) return null;

  const chapterIndex = project.chapters.findIndex((ch) => ch.id === chapterId);
  if (chapterIndex < 0) return null;

  return {
    project,
    chapter: project.chapters[chapterIndex],
    chapterIndex
  };
}
