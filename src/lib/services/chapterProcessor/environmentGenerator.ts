import { getProjectAndChapter, saveProject } from './utils';
import { generateEnvironmentReferenceImages } from '@/lib/services/environmentGenerator';
import type { EnvironmentsStepData, StepResult } from './types';

/**
 * 为章节生成环境参考图（内部调用版本）
 * @param projectId 项目 ID
 * @param chapterId 章节 ID
 * @param skipStatusCheck 是否跳过状态检查（内部调用时使用）
 * @returns 生成的环境名称列表
 */
export async function generateEnvironmentsInternal(
  projectId: string,
  chapterId: string,
  skipStatusCheck = false
): Promise<StepResult<EnvironmentsStepData>> {
  try {
    const result = await getProjectAndChapter(projectId, chapterId);
    if (!result) {
      return { success: false, error: 'Project or chapter not found' };
    }

    const { project, chapter } = result;
    const _styleId = project.settings?.artStyle?.styleId;

    // v7.1.0: 通过字段检测判断是否已解析（scenes.length > 0）
    if (!skipStatusCheck && chapter.scenes.length === 0) {
      return { success: false, error: 'Chapter must be parsed first' };
    }

    const envLibrary = project.sceneEnvironmentLibrary || [];
    const environmentsToGenerate = envLibrary.filter(env => !env.referenceImageUrl);

    if (environmentsToGenerate.length === 0) {
      return {
        success: true,
        data: { generatedEnvironments: [] },
      };
    }

    const generatedImages = await generateEnvironmentReferenceImages(
      environmentsToGenerate.map(env => ({ name: env.name, description: env.description })),
      projectId,
      _styleId
    );

    const generatedEnvironments: string[] = [];
    for (const image of generatedImages) {
      const env = envLibrary.find(e => e.name === image.environmentId);
      if (env) {
        env.referenceImageUrl = image.imagePath;
        env.generatedImageUrl = image.imagePath;
        env.createdPrompt = image.createdPrompt;
        env.isSystemGenerated = true;
        generatedEnvironments.push(env.name);
      }
    }

    await saveProject(project);

    return {
      success: true,
      data: { generatedEnvironments },
    };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    return { success: false, error: msg };
  }
}

/**
 * 为章节生成环境参考图
 * @param projectId 项目 ID
 * @param chapterId 章节 ID
 * @returns 生成的环境名称列表
 */
export async function generateEnvironments(
  projectId: string,
  chapterId: string
): Promise<StepResult<EnvironmentsStepData>> {
  try {
    const result = await getProjectAndChapter(projectId, chapterId);
    if (!result) {
      return { success: false, error: 'Project or chapter not found' };
    }

    const { project, chapter } = result;
    const _styleId = project.settings?.artStyle?.styleId;

    // v7.1.0: 通过字段检测判断是否已解析（scenes.length > 0）
    if (chapter.scenes.length === 0) {
      return { success: false, error: 'Chapter must be parsed first' };
    }

    const envLibrary = project.sceneEnvironmentLibrary || [];
    const environmentsToGenerate = envLibrary.filter(env => !env.referenceImageUrl);

    if (environmentsToGenerate.length === 0) {
      return {
        success: true,
        data: { generatedEnvironments: [] },
      };
    }

    const generatedImages = await generateEnvironmentReferenceImages(
      environmentsToGenerate.map(env => ({ name: env.name, description: env.description })),
      projectId,
      _styleId
    );

    const generatedEnvironments: string[] = [];
    for (const image of generatedImages) {
      const env = envLibrary.find(e => e.name === image.environmentId);
      if (env) {
        env.referenceImageUrl = image.imagePath;
        env.generatedImageUrl = image.imagePath;
        env.createdPrompt = image.createdPrompt;
        env.isSystemGenerated = true;
        generatedEnvironments.push(env.name);
      }
    }

    // v7.1.0: 无需设置状态，通过字段检测判断
    return {
      success: true,
      data: { generatedEnvironments },
    };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    return { success: false, error: msg };
  }
}
