import { getProjectAndChapter, saveProject } from './utils';
import { generateCharacterReferenceImages } from '@/lib/services/characterReferenceGenerator';
import type { CharactersStepData, StepResult } from './types';
import type { CharacterProfile } from '@/types';


/**
 * 生成章节中的新角色
 * @param projectId 项目 ID
 * @param chapterId 章节 ID
 * @returns 生成的角色名称列表
 */
export async function generateCharacters(
  projectId: string,
  chapterId: string
): Promise<StepResult<CharactersStepData>> {
  try {
    const result = await getProjectAndChapter(projectId, chapterId);
    if (!result) {
      return { success: false, error: 'Project or chapter not found' };
    }

    const { project, chapter } = result;

    const styleId = project.settings?.artStyle?.styleId;

    // v7.1.0: 通过字段检测判断是否已解析（scenes.length > 0）
    if (chapter.scenes.length === 0) {
      return { success: false, error: 'Chapter must be parsed first' };
    }

    // v7.1.0: 查找章节中引用的角色（从 project.characterLibrary 中查找）
    // 这些角色在 parseChapter 时已经添加到角色库，包含解析时生成的 visualTraits 和 basePrompt
    const chapterCharacterNames = new Set<string>();
    for (const scene of chapter.scenes) {
      for (const char of scene.characters || []) {
        chapterCharacterNames.add(char.name);
      }
    }

    // 过滤出还没有生成参考图的角色（referenceImages 为空）
    const charactersToGenerate: CharacterProfile[] = [];
    for (const name of chapterCharacterNames) {
      const libraryChar = project.characterLibrary.find(c => c.name === name);
      if (libraryChar && libraryChar.visual.referenceImages.length === 0) {
        charactersToGenerate.push(libraryChar);
      }
    }

    if (charactersToGenerate.length === 0) {
      // v7.1.0: 无需设置状态，通过字段检测判断
      return {
        success: true,
        data: { generatedCharacters: [] },
      };
    }

    const generatedCharacters: string[] = [];

    // v7.1.0: 直接使用解析时生成的 visualTraits 和 basePrompt（无需额外 LLM 调用）
    for (const character of charactersToGenerate) {
      const refImages = await generateCharacterReferenceImages(
        character,
        projectId,
        styleId
      );

      if (refImages.length > 0) {
        // 更新角色库中的 referenceImages
        const newRefImage = {
          id: `ref-${Date.now()}`,
          source: 'generated' as const,
          url: refImages[0].url,
          isPrimary: true,
          createdAt: new Date(),
        };
        character.visual.referenceImages.push(newRefImage);
        generatedCharacters.push(character.name);
      }
    }

    // v7.0.0: 角色生成完成后，同步生成环境参考图（直接完成，不设置中间状态）
    const { generateEnvironmentsInternal } = await import('./environmentGenerator');
    const envResult = await generateEnvironmentsInternal(projectId, chapterId, true);

    if (!envResult.success) {
      console.error('[generateCharacters] 环境生成失败:', envResult.error);
      // 环境生成失败不影响角色生成结果，继续返回
    }

    // v7.1.0: 保存项目（角色参考图已更新）
    await saveProject(project);

    // v7.1.0: 无需设置状态，通过字段检测判断
    return {
      success: true,
      data: { generatedCharacters },
    };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    // v7.1.0: 不再设置 error 状态，通过 error 字段和返回结果判断
    return { success: false, error: msg };
  }
}

/**
 * 重新生成角色图像
 * @param projectId 项目 ID
 * @param chapterId 章节 ID
 * @param characterName 角色名称
 * @returns 新的参考图像 URL
 */
export async function regenerateCharacterImage(
  projectId: string,
  chapterId: string,
  characterName: string
): Promise<StepResult<{ referenceImageUrl: string }>> {
  try {
    const result = await getProjectAndChapter(projectId, chapterId);
    if (!result) {
      return { success: false, error: 'Project or chapter not found' };
    }

    const { project } = result;
    const styleId = project.settings?.artStyle?.styleId;

    // 从 characterLibrary 查找角色
    const libraryChar = project.characterLibrary.find(
      (c) => c.name === characterName
    );

    if (!libraryChar) {
      return { success: false, error: `角色 "${characterName}" 不存在于角色库中` };
    }

    // 获取角色的 basePrompt 和 traits
    const basePrompt = libraryChar?.visual?.basePrompt || characterName;
    const traits = libraryChar?.visual?.traits?.distinctiveFeatures || [];
    const ageApparent = libraryChar?.visual?.traits?.ageApparent || '未知';
    const temperament = libraryChar?.visual?.traits?.temperament || '未知';

    const refImages = await generateCharacterReferenceImages(
      {
        name: characterName,
        visual: {
          basePrompt,
          traits: {
            appearance: basePrompt,
            ageApparent: ageApparent,
            distinctiveFeatures: traits,
            temperament: temperament,
          },
          referenceImages: [],
          outfits: [],
        },
        voice: libraryChar?.voice || {
          voiceType: 'zh_male_shaonianzixin_moon_bigtts',
          name: '默认音色',
        },
        metadata: libraryChar?.metadata || {
          firstAppearance: result.chapter.order,
          appearanceCount: 1,
          type: 'major',
        },
      },
      projectId,
      styleId
    );

    if (refImages.length === 0) {
      return { success: false, error: 'Failed to generate reference image' };
    }

    const newImageUrl = refImages[0].url;

    // 更新角色库中的 referenceImages
    const newRefImage = {
      id: `ref-${Date.now()}`,
      source: 'generated' as const,
      url: newImageUrl,
      isPrimary: true,
      createdAt: new Date(),
    };
    
    // 将之前的 primary 图片设为非 primary
    for (const img of libraryChar.visual.referenceImages) {
      img.isPrimary = false;
    }
    libraryChar.visual.referenceImages.push(newRefImage);

    await saveProject(project);

    return {
      success: true,
      data: { referenceImageUrl: newImageUrl },
    };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    return { success: false, error: msg };
  }
}

/**
 * 重新生成角色语音配置
 * @param projectId 项目 ID
 * @param chapterId 章节 ID
 * @param characterName 角色名称
 * @param voiceConfig 新的语音配置
 * @returns 更新后的语音配置
 */
export async function regenerateCharacterVoice(
  projectId: string,
  chapterId: string,
  characterName: string,
  voiceConfig: { voiceType: string; name: string; speed?: number; pitch?: number }
): Promise<StepResult<{ voice: typeof voiceConfig }>> {
  try {
    const result = await getProjectAndChapter(projectId, chapterId);
    if (!result) {
      return { success: false, error: 'Project or chapter not found' };
    }

    const { project } = result;

    // 从 characterLibrary 查找角色
    const libraryChar = project.characterLibrary.find(
      (c) => c.name === characterName
    );

    if (!libraryChar) {
      return { success: false, error: `角色 "${characterName}" 不存在于角色库中` };
    }

    // 更新角色库中的音色
    libraryChar.voice = voiceConfig;

    await saveProject(project);

    return {
      success: true,
      data: { voice: voiceConfig },
    };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    return { success: false, error: msg };
  }
}
