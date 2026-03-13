import { Project } from '@/lib/db/models/Project';
import { ProcessingStep } from '@/lib/utils/progress/types';

/**
 * 更新章节处理进度
 * @param projectId 项目 ID
 * @param chapterId 章节 ID
 * @param currentScene 当前场景索引
 * @param totalScenes 总场景数
 * @param currentStep 当前处理步骤
 */
export async function updateChapterProgress(
  projectId: string,
  chapterId: string,
  currentScene: number,
  totalScenes: number,
  currentStep: ProcessingStep
): Promise<void> {
  await Project.updateOne(
    { _id: projectId, 'chapters.id': chapterId },
    {
      $set: {
        'chapters.$.processingProgress': {
          currentScene,
          totalScenes,
          currentStep,
          lastUpdatedAt: new Date(),
        },
      },
    }
  );
}
