import { generateImage } from '@/lib/volcengine/image';
import { saveImage } from '@/lib/services/storage';
import { getStylePromptConfig, type StylePromptConfig } from '@/lib/services/styleService';
import type { CharacterInfo } from '@/lib/langchain/utils/characterLibrary';

export interface CharacterBaseImage {
  characterId: string;
  imagePath: string;
  prompt: string;
  styleName: string;
}

export async function generateCharacterBaseImage(
  character: CharacterInfo,
  projectId: string,
  styleId?: string
): Promise<CharacterBaseImage> {
  const styleConfig = getStylePromptConfig(styleId);
  const fullPrompt = `${character.visualPrompt}，${styleConfig.name}，${styleConfig.positive}，人物肖像，正脸，免冠`;

  const result = await generateImage({
    prompt: fullPrompt,
    negativePrompt: styleConfig.negative,
    width: 512,
    height: 512,
    seed: Math.floor(Math.random() * 1000000),
  });

  if (!result.success || !result.data) {
    throw new Error(`生成角色基准图失败: ${result.error || 'Unknown error'}`);
  }

  const filename = `character_${character.name}_base.png`;
  const imageData = result.data.imageData;
  if (!imageData) {
    throw new Error('生成角色基准图失败: 无图像数据');
  }
  
  const saveResult = await saveImage(
    projectId,
    filename,
    Buffer.from(imageData, 'base64')
  );

  if (!saveResult.success || !saveResult.path) {
    throw new Error(`保存角色基准图失败: ${saveResult.error?.message}`);
  }

  return {
    characterId: character.name,
    imagePath: saveResult.path,
    prompt: fullPrompt,
    styleName: styleConfig.name,
  };
}

export async function generateCharacterLibrary(
  characters: CharacterInfo[],
  projectId: string,
  styleId?: string
): Promise<CharacterBaseImage[]> {
  const results: CharacterBaseImage[] = [];

  for (const character of characters) {
    const result = await generateCharacterBaseImage(character, projectId, styleId);
    results.push(result);
  }

  return results;
}

export async function generateCharacterReferenceImage(
  characterName: string,
  baseImagePath: string,
  sceneDescription: string,
  projectId: string,
  styleConfig?: StylePromptConfig
): Promise<string> {
  const styleText = styleConfig 
    ? `${styleConfig.name}，${styleConfig.positive}`
    : '动漫风格，高清细节';
  const prompt = `角色 ${characterName}，${sceneDescription}，${styleText}，保持角色一致性`;

  const result = await generateImage({
    prompt,
    referenceImagePath: baseImagePath,
    referenceType: 'character',
    width: 1024,
    height: 576,
    negativePrompt: styleConfig?.negative,
  });

  if (!result.success || !result.data) {
    throw new Error(`生成角色参考图失败: ${result.error || 'Unknown error'}`);
  }

  const filename = `character_${characterName}_scene_${Date.now()}.png`;
  const imageData = result.data.imageData;
  if (!imageData) {
    throw new Error('生成角色参考图失败: 无图像数据');
  }
  
  const saveResult = await saveImage(
    projectId,
    filename,
    Buffer.from(imageData, 'base64')
  );

  if (!saveResult.success || !saveResult.path) {
    throw new Error(`保存角色参考图失败: ${saveResult.error?.message}`);
  }

  return saveResult.path;
}
