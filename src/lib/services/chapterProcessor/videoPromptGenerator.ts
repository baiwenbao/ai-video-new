import { getProjectAndChapter, saveProject } from './utils';
import type { StepResult } from './types';
import type { MotionType } from '@/types';

export interface VideoPromptStepData {
  generatedCount: number;
  totalScenes: number;
}

/**
 * 生成场景视频提示词（降级方案）
 * 
 * v7.1.7: videoPrompt 现在由 LLM 在解析阶段直接生成
 * 此服务作为降级方案，用于：
 * - 补充旧数据（LLM 未生成 videoPrompt 的场景）
 * - 重新生成视频提示词（用户需要修改时）
 * 
 * @param projectId 项目 ID
 * @param chapterId 章节 ID
 * @returns 生成结果
 */
export async function generateVideoPrompts(
  projectId: string,
  chapterId: string
): Promise<StepResult<VideoPromptStepData>> {
  try {
    const result = await getProjectAndChapter(projectId, chapterId);
    if (!result) {
      return { success: false, error: 'Project or chapter not found' };
    }

    const { project, chapter } = result;

    // 验证前置条件：场景已解析
    if (!chapter.scenes || chapter.scenes.length === 0) {
      return { success: false, error: '请先解析章节' };
    }

    // 验证前置条件：场景图片已生成
    const scenesWithoutImage = chapter.scenes.filter(s => !s.assets?.imageUrl);
    if (scenesWithoutImage.length > 0) {
      return { success: false, error: '请先生成所有场景图片' };
    }

    let generatedCount = 0;

    // 为每个场景生成视频提示词
    for (const scene of chapter.scenes) {
      // 如果已有视频提示词，跳过
      const sceneVisual = scene.shots?.[0]?.visual;
      if (sceneVisual?.videoPrompt) {
        continue;
      }

      // 使用图片提示词生成视频提示词
      const imagePrompt = sceneVisual?.prompt || '';
      if (!imagePrompt) {
        continue;
      }

      // 根据图片提示词生成视频提示词
      // 视频提示词需要包含运镜方式、动态效果等
      const videoPrompt = buildVideoPromptFromImage(imagePrompt, sceneVisual?.motionType as MotionType | undefined);

      if (scene.shots?.[0]?.visual) {
        (scene.shots[0].visual as any).videoPrompt = videoPrompt;
      }
      generatedCount++;
    }

    await saveProject(project);

    return {
      success: true,
      data: {
        generatedCount,
        totalScenes: chapter.scenes.length,
      },
    };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    console.error('[generateVideoPrompts] Error:', msg);
    return { success: false, error: msg };
  }
}

/**
 * 根据图片提示词生成视频提示词
 * @param imagePrompt 图片提示词（中文）
 * @param motionType 运镜类型
 * @returns 视频提示词（中文）
 */
function buildVideoPromptFromImage(imagePrompt: string, motionType?: MotionType): string {
  // 使用标准的运镜描述（与 videoPrompt.ts 一致）
  const motionDescriptions: Record<string, string> = {
    static: '固定镜头，画面稳定，细微动作',
    slow_pan: '镜头缓慢平移，展现环境细节',
    zoom_in: '镜头缓缓推进，聚焦主体表情',
    zoom_out: '镜头缓缓拉远，展现环境全貌',
    pan_left: '镜头从右向左平移，展现横向空间',
    pan_right: '镜头从左向右平移，展现横向空间',
    dynamic: '动态镜头，富有节奏感和视觉冲击力',
  };

  const motionDesc = motionType && motionDescriptions[motionType]
    ? motionDescriptions[motionType]
    : motionDescriptions.static;

  // 添加视频质量描述
  const qualityDesc = '电影级画质，流畅动作，高清晰度，细节丰富';

  // 组合视频提示词：基础图片提示词 + 运镜描述 + 质量描述
  // 中文提示词已包含完整画面描述，无需额外扩展
  return `${imagePrompt}，${motionDesc}，${qualityDesc}`;
}
