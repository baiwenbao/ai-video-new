import {
  STYLE_DEFINITIONS,
  DEFAULT_STYLE,
  STYLE_IDS,
  getStyleById,
  type StyleDefinition,
} from '@/lib/constants/styles';

export interface StylePromptConfig {
  positive: string;
  negative: string;
  name: string;
}

/**
 * 获取风格提示词配置
 *
 * 风格定义存储在代码中，而非数据库，以确保：
 * 1. 更好的版本控制
 * 2. 避免数据库查询开销
 * 3. 确保风格配置的一致性
 *
 * @param styleId 风格 ID（可选）
 * @returns 风格提示词配置
 */
export function getStylePromptConfig(styleId?: string): StylePromptConfig {
  const style = getStyleById(styleId);

  return {
    name: style.name,
    positive: style.promptConfig.positive,
    negative: style.promptConfig.negative,
  };
}

/**
 * 获取完整的风格定义
 *
 * @param styleId 风格 ID（可选）
 * @returns 风格定义
 */
export function getStyleDefinition(styleId?: string): StyleDefinition {
  return getStyleById(styleId);
}

/**
 * 获取所有可用的风格列表
 *
 * @returns 风格定义数组
 */
export function getAllStyles(): readonly StyleDefinition[] {
  return STYLE_DEFINITIONS;
}

/**
 * 获取默认风格（韩漫厚涂风 - 爆款首选）
 *
 * @returns 默认风格定义
 */
export function getDefaultStyle(): StyleDefinition {
  return DEFAULT_STYLE;
}

/**
 * 根据题材推荐风格
 *
 * @param genre 题材类型
 * @returns 推荐的风格定义
 */
export function recommendStyleForGenre(genre: string): StyleDefinition {
  const genreLower = genre.toLowerCase();

  // 复仇爽文、都市逆袭 → 韩漫厚涂风（爆款首选）
  if (genreLower.includes('复仇') || genreLower.includes('爽文') ||
      genreLower.includes('逆袭') || genreLower.includes('都市')) {
    return getStyleById(STYLE_IDS.MANHWA);
  }

  // 修仙、玄幻 → 国漫玄幻风（付费率高）
  if (genreLower.includes('修仙') || genreLower.includes('玄幻') ||
      genreLower.includes('仙侠') || genreLower.includes('古风')) {
    return getStyleById(STYLE_IDS.XIANXIA);
  }

  // 恋爱、甜宠 → 日系赛璐璐
  if (genreLower.includes('恋爱') || genreLower.includes('甜宠') ||
      genreLower.includes('日常')) {
    return getStyleById(STYLE_IDS.ANIME);
  }

  // 悬疑、惊悚 → 新国潮韩漫风
  if (genreLower.includes('悬疑') || genreLower.includes('惊悚')) {
    return getStyleById(STYLE_IDS.NEW_CHINESE);
  }

  // 超级英雄、动作 → 美漫风格
  if (genreLower.includes('英雄') || genreLower.includes('动作')) {
    return getStyleById(STYLE_IDS.COMIC);
  }

  // 现实、情感 → 写实风格
  if (genreLower.includes('现实') || genreLower.includes('情感')) {
    return getStyleById(STYLE_IDS.REALISTIC);
  }

  // 默认返回韩漫厚涂风（爆款首选）
  return DEFAULT_STYLE;
}

/**
 * 获取风格的音色配置
 *
 * @param styleId 风格 ID（可选）
 * @returns 音色配置，未找到返回 null
 */
export function getStyleVoiceConfig(styleId?: string): {
  voiceType: string;
  speed: number;
  pitch: number;
  description: string;
} | null {
  const style = getStyleById(styleId);
  return style.voiceConfig || null;
}
