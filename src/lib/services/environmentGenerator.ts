import { generateImage } from '@/lib/volcengine/image';
import { saveImage } from '@/lib/services/storage';
import { getStylePromptConfig } from '@/lib/services/styleService';
import { generateSceneImagePrompt } from '@/lib/services/scenePromptGenerator';
import type { SceneEnvironment } from '@/types/domain/sceneEnvironment';

export interface EnvironmentReferenceImage {
  environmentId: string;
  imagePath: string;
  prompt?: string;
  createdPrompt: string;
  styleName: string;
}

/**
 * 为单个环境生成参考图片
 */
export async function generateEnvironmentReferenceImage(
  environment: Pick<SceneEnvironment, 'name' | 'description'>,
  projectId: string,
  styleId?: string
): Promise<EnvironmentReferenceImage> {
  // 1. 获取风格配置
  const styleConfig = getStylePromptConfig(styleId);

  // 2. 生成场景描述提示词
  const scenePromptResult = await generateSceneImagePrompt(
    environment.name,
    environment.description || environment.name,
    styleConfig.positive,
    styleConfig.negative
  );

  if (!scenePromptResult.success || !scenePromptResult.prompt) {
    throw new Error(`生成环境提示词失败:${scenePromptResult.error || 'Unknown error'}`);
  }

  // 3. 生成环境参考图（不使用参考图，纯文本生成）
  const result = await generateImage({
    prompt: scenePromptResult.prompt,
    negativePrompt: styleConfig.negative,
    width: 512,
    height: 512,
    seed: Math.floor(Math.random() * 1000000),
  });

  if (!result.success || !result.data) {
    throw new Error(`生成环境参考图失败:${result.error || 'Unknown error'}`);
  }

  const imageData = result.data.imageData;
  if (!imageData) {
    throw new Error('生成环境参考图失败:无图像数据');
  }

  // 4. 保存图片到存储
  const filename = `environment_${environment.name.replace(/\s+/g, '_')}_reference.png`;
  const saveResult = await saveImage(
    projectId,
    filename,
    Buffer.from(imageData, 'base64')
  );

  if (!saveResult.success || !saveResult.url) {
    throw new Error(`保存环境参考图失败:${saveResult.error || 'Unknown error'}`);
  }

  return {
    environmentId: environment.name,
    imagePath: saveResult.url,
    prompt: scenePromptResult.prompt,
    createdPrompt: scenePromptResult.prompt,
    styleName: styleConfig.name,
  };
}

/**
 * 批量生成环境参考图片
 */
export async function generateEnvironmentReferenceImages(
  environments: Array<Pick<SceneEnvironment, 'name' | 'description'>>,
  projectId: string,
  styleId?: string
): Promise<EnvironmentReferenceImage[]> {
  const results: EnvironmentReferenceImage[] = [];

  for (const env of environments) {
    try {
      const result = await generateEnvironmentReferenceImage(env, projectId, styleId);
      results.push(result);
    } catch (error) {
      console.error(`Failed to generate environment image for ${env.name}:`, error);
      // 继续处理其他环境
    }
  }

  return results;
}

/**
 * 使用风格配置生成环境提示词
 */
export async function generateEnvironmentPrompt(
  name: string,
  description: string,
  styleId?: string
): Promise<string> {
  const styleConfig = getStylePromptConfig(styleId);
  
  const scenePromptResult = await generateSceneImagePrompt(
    name,
    description,
    styleConfig.positive,
    styleConfig.negative
  );

  if (!scenePromptResult.success || !scenePromptResult.prompt) {
    throw new Error(`生成环境提示词失败:${scenePromptResult.error || 'Unknown error'}`);
  }

  return scenePromptResult.prompt;
}
