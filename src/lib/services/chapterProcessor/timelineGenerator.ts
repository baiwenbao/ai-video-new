import { getProjectAndChapter, saveProject } from './utils';
import { calculateTimeline } from '@/lib/utils/timeline';
import type { Scene } from '@/types';

/**
 * 生成场景时间线（v7.0.0 - 基于字段检测）
 * 
 * 设计原则：
 * - 不再依赖状态，直接检查场景字段
 * - 时间线计算完成后自动设置为 completed
 * 
 * @param projectId 项目 ID
 * @param chapterId 章节 ID
 */
export async function generateTimeline(
  projectId: string,
  chapterId: string
): Promise<void> {
  const result = await getProjectAndChapter(projectId, chapterId);
  if (!result) {
    throw new Error('Project or chapter not found');
  }

  const { project, chapter } = result;

  // v7.0.0: 验证场景视频已生成（基于字段检测）
  const scenesWithVideo = chapter.scenes.filter(s => s.assets?.videoPath);
  if (scenesWithVideo.length !== chapter.scenes.length) {
    throw new Error('请先生成所有场景视频');
  }

  const scenesWithTimeline = calculateTimeline(
    chapter.scenes as unknown as Scene[]
  );

  chapter.scenes = scenesWithTimeline as unknown as typeof chapter.scenes;

  await saveProject(project);
}
