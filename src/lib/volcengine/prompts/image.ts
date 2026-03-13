import type { StylePromptConfig } from '@/lib/services/styleService';
import {
  buildScenePrompt as buildStructuredScenePrompt,
  buildNegativePrompt,
  type StructuredScenePrompt,
} from './structuredImagePrompt';

export interface CharacterProfile {
  name: string;
  appearance: string;
  clothing: string;
  expression: string;
}

export function buildCharacterPrompt(
  basePrompt: string,
  character: CharacterProfile,
  styleConfig?: StylePromptConfig
): string {
  const styleText = styleConfig
    ? `${styleConfig.name}，${styleConfig.positive}`
    : '动漫风格，高清细节，色彩鲜艳';

  return `${basePrompt}

角色特征：
- 姓名：${character.name}
- 外貌：${character.appearance}
- 服装：${character.clothing}
- 表情：${character.expression}

风格：${styleText}`.trim();
}

/**
 * 从场景数据构建结构化提示词
 */
function buildStructuredScenePromptFromData(
  scenePrompt: string,
  characterNames: string[],
  _characterBaseImages: Record<string, string>,
  environment?: { name: string; description: string },
  _motionType: string = 'static',  // 保留参数兼容，但不再使用（图片是静态的）
  artStyle: string = '动漫风格'
): {
  structured: StructuredScenePrompt;
  consistencyNote: string;
} {
  // 从环境变量获取画面比例，默认为 16:9 横屏
  const envAspectRatio = process.env.IMAGE_GENERATION_ASPECT_RATIO || '16:9';
  
  // 根据比例构建描述
  const aspectRatioDesc = envAspectRatio === '9:16'
    ? '9:16 竖屏构图，纵向画面，适合抖音移动端'
    : envAspectRatio === '3:4'
      ? '3:4 竖屏构图，适合小红书'
      : '16:9 横屏构图，横向画面，适合 B 站/YouTube';

  // 构建环境对象
  const envPrompt = environment
    ? {
        name: environment.name,
        description: environment.description,
      }
    : undefined;

  // 构建角色列表
  const characters = characterNames.map(name => ({
    name,
    position: '中景',
    pose: '自然姿态',
    expression: '自然表情',
  }));

  // 构建结构化提示词
  const structured: StructuredScenePrompt = {
    environment: envPrompt || {
      name: '通用场景',
      description: scenePrompt,
    },
    scene: {
      description: scenePrompt + '，' + aspectRatioDesc,
      keyElements: [],
    },
    characters,
    composition: {
      shotType: '中景',
      angle: '平视',
    },
    style: {
      artStyle,
      renderingStyle: '赛璐璐上色',
      quality: '高清细节，8K 分辨率，电影级品质',
    },
    lighting: {
      type: '自然光',
      effects: ['丁达尔效应', '体积光'],
      mood: '符合场景氛围',
    },
  };

  // 角色一致性说明
  const consistencyNote = characterNames.length > 0
    ? `保持${characterNames.join('、')}的外貌、服装、配饰与角色参考图一致`
    : '';

  return { structured, consistencyNote };
}

/**
 * 增强版图生图提示词生成器（使用结构化提示词）
 */
export function buildImageToImagePromptEnhanced(
  scenePrompt: string,
  characters: CharacterProfile[],
  characterBaseImages: Record<string, string>,
  sceneEnvironmentRef?: string,
  environmentName?: string,
  environmentDescription?: string,
  styleConfig?: StylePromptConfig,
  motionType?: string
): {
  prompt: string;
  referenceImages: string[];
  referenceType?: 'character' | 'style' | 'composition';
  negativePrompt?: string;
} {
  const characterNames = characters.map(c => c.name);
  
  // 构建结构化提示词
  const { structured, consistencyNote } = buildStructuredScenePromptFromData(
    scenePrompt,
    characterNames,
    characterBaseImages,
    environmentName && environmentDescription
      ? { name: environmentName, description: environmentDescription }
      : undefined,
    motionType,
    styleConfig?.name || '动漫风格'
  );

  // 使用结构化生成器
  const prompt = buildStructuredScenePrompt(structured, characterNames);
  
  // 添加参考图片说明
  const refImagesCount = (sceneEnvironmentRef ? 1 : 0) + characterNames.length;
  const refImagesNote = refImagesCount > 0
    ? `\n【参考图】共${refImagesCount}张参考图，${sceneEnvironmentRef ? '图 1 是环境场景，' : ''}${characterNames.map((name, i) => `图${sceneEnvironmentRef ? i + 2 : i + 1}是${name}`).join('，')}`
    : '';
  
  const fullPrompt = prompt + refImagesNote + (consistencyNote ? `\n\n${consistencyNote}` : '');

  // 准备参考图片
  const referenceImages: string[] = [
    ...(sceneEnvironmentRef ? [sceneEnvironmentRef] : []),
    ...characterNames
      .map(name => characterBaseImages[name])
      .filter((value): value is string => Boolean(value))
  ];

  const referenceType: 'character' | 'style' | 'composition' = sceneEnvironmentRef
    ? 'composition'
    : 'character';

  // 生成针对性负面提示词
  const negativePrompt = buildNegativePrompt(styleConfig?.negative || '', {
    forScene: true,
    extraKeywords: characterNames.length === 0 ? [] : ['角色变形', '服装不一致'],
  });

  return {
    prompt: fullPrompt,
    referenceImages,
    referenceType,
    negativePrompt,
  };
}

/**
 * 标准版图生图提示词生成器（兼容旧版，内部使用结构化提示词）
 */
export function buildImageToImagePrompt(
  scenePrompt: string,
  characterNames: string[],
  characterBaseImages: Record<string, string>,
  sceneEnvironmentRef?: string,
  environmentName?: string,
  environmentDescription?: string,
  styleConfig?: StylePromptConfig,
  motionType?: string
): {
  prompt: string;
  referenceImages: string[];
  referenceType?: 'character' | 'style' | 'composition';
  negativePrompt?: string;
} {
  // 使用结构化提示词生成器
  const { structured, consistencyNote } = buildStructuredScenePromptFromData(
    scenePrompt,
    characterNames,
    characterBaseImages,
    environmentName && environmentDescription
      ? { name: environmentName, description: environmentDescription }
      : undefined,
    motionType,
    styleConfig?.name || '动漫风格'
  );

  // 生成结构化提示词
  const prompt = buildStructuredScenePrompt(structured, characterNames);
  
  // 添加参考图片说明
  const refImagesCount = (sceneEnvironmentRef ? 1 : 0) + characterNames.length;
  const refImagesNote = refImagesCount > 0
    ? `\n【参考图】共${refImagesCount}张参考图，${sceneEnvironmentRef ? '图 1 是环境场景，' : ''}${characterNames.map((name, i) => `图${sceneEnvironmentRef ? i + 2 : i + 1}是${name}`).join('，')}`
    : '';
  
  const fullPrompt = prompt + refImagesNote + (consistencyNote ? `\n\n${consistencyNote}` : '');

  // 准备参考图片
  const referenceImages: string[] = [
    ...(sceneEnvironmentRef ? [sceneEnvironmentRef] : []),
    ...characterNames
      .map(name => characterBaseImages[name])
      .filter((value): value is string => Boolean(value))
  ];

  const referenceType: 'character' | 'style' | 'composition' = sceneEnvironmentRef
    ? 'composition'
    : 'character';

  // 生成针对性负面提示词
  const negativePrompt = buildNegativePrompt(styleConfig?.negative || '', {
    forScene: true,
  });

  return {
    prompt: fullPrompt,
    referenceImages,
    referenceType,
    negativePrompt,
  };
}
