/**
 * 风格×音色关联预设
 *
 * 为不同艺术风格和情绪匹配最合适的音色、语速、音调
 * 实现视听统一，提升沉浸感
 *
 * 注意：此处定义的风格必须与数据库中的 Style 模型保持一致
 * 数据库风格列表：src/lib/db/seed/styles.ts
 */

export interface VoicePreset {
  voiceType: string;  // 火山引擎音色 ID
  speed: number;      // 语速倍率
  pitch: number;      // 音调偏移
  description: string; // 描述
}

export interface StyleVoicePreset {
  narration: VoicePreset;
  emotionSpeedMap?: Record<string, number>;  // 情绪×语速映射
  emotionPitchMap?: Record<string, number>;  // 情绪×音调映射
}

/**
 * 风格×音色预设库
 *
 * 数据来源：基于爆款动态漫音频分析 + 用户反馈
 *
 * 风格映射关系：
 * - 韩漫厚涂风 (manhwa) ← 复仇爽文风
 * - 日系赛璐璐 (anime) ← 恋爱甜宠风
 * - 国漫玄幻风 (xianxia) ← 古风仙侠风
 * - 新国潮韩漫风 (new_chinese)
 * - 美漫风格 (comic)
 * - 写实风格 (realistic)
 */
export const STYLE_VOICE_PRESETS: Record<string, StyleVoicePreset> = {
  // ==================== 韩漫厚涂风 (manhwa) ====================
  // 适用：爽文、复仇、逆袭题材（爆款首选）
  '韩漫厚涂风': {
    narration: {
      voiceType: 'zh_male_zhilun_moon_bigtts',  // 智伦 - 沉稳男声
      speed: 0.95,
      pitch: -2,
      description: '沉稳有力，适合爽文、玄幻题材',
    },
    emotionSpeedMap: {
      '爽': 1.3,    // 复仇爽文风配置
      '燃': 1.25,
      '虐': 0.8,
      '平静': 0.95,
      '紧张': 1.2,
      '甜': 1.0,
      '压抑': 0.75,
      '震惊': 1.0,
    },
    emotionPitchMap: {
      '爽': 4,
      '燃': 4,
      '虐': -4,
      '平静': -1,
      '紧张': 2,
      '甜': 1,
      '压抑': -3,
      '震惊': 0,
    },
  },

  // ==================== 日系赛璐璐 (anime) ====================
  // 适用：恋爱、日常、轻小说改编
  '日系赛璐璐': {
    narration: {
      voiceType: 'zh_female_tianmei_moon_bigtts',  // 甜美女声（恋爱甜宠风配置）
      speed: 1.1,
      pitch: 2,
      description: '甜美可爱，适合恋爱、甜宠题材',
    },
    emotionSpeedMap: {
      '爽': 1.2,
      '燃': 1.15,
      '虐': 0.85,
      '平静': 1.0,
      '紧张': 1.1,
      '甜': 1.15,   // 甜宠向更快
      '压抑': 0.8,
      '震惊': 1.05,
    },
    emotionPitchMap: {
      '爽': 4,
      '燃': 3,
      '虐': -3,
      '平静': 1,
      '紧张': 2,
      '甜': 4,
      '压抑': -2,
      '震惊': 3,
    },
  },

  // ==================== 国漫玄幻风 (xianxia) ====================
  // 适用：修仙、玄幻题材（付费率高）
  '国漫玄幻风': {
    narration: {
      voiceType: 'zh_male_zhilun_moon_bigtts',  // 智伦 - 沉稳男声
      speed: 0.85,   // 古风仙侠风配置，更慢更有韵味
      pitch: -2,
      description: '古风韵味，厚重沉稳，适合仙侠、玄幻题材',
    },
    emotionSpeedMap: {
      '爽': 1.25,
      '燃': 1.3,
      '虐': 0.75,   // 虐心更慢
      '平静': 0.9,
      '紧张': 1.15,
      '甜': 1.0,
      '压抑': 0.75,
      '震惊': 0.95,
    },
    emotionPitchMap: {
      '爽': 3,
      '燃': 5,
      '虐': -5,
      '平静': -1,
      '紧张': 2,
      '甜': 1,
      '压抑': -3,
      '震惊': 0,
    },
  },

  // ==================== 新国潮韩漫风 (new_chinese) ====================
  // 适用：打造 IP 记忆点，差异化风格
  '新国潮韩漫风': {
    narration: {
      voiceType: 'zh_male_zhilun_moon_bigtts',  // 智伦 - 沉稳男声
      speed: 0.9,
      pitch: -2,
      description: '沉稳有力，适合新国潮、差异化题材',
    },
    emotionSpeedMap: {
      '爽': 1.25,
      '燃': 1.25,
      '虐': 0.8,
      '平静': 0.95,
      '紧张': 1.15,
      '甜': 1.05,
      '压抑': 0.8,
      '震惊': 1.0,
    },
    emotionPitchMap: {
      '爽': 3,
      '燃': 4,
      '虐': -4,
      '平静': -1,
      '紧张': 2,
      '甜': 2,
      '压抑': -3,
      '震惊': 0,
    },
  },

  // ==================== 美漫风格 (comic) ====================
  // 适用：超级英雄、动作题材
  '美漫风格': {
    narration: {
      voiceType: 'zh_male_zhilun_moon_bigtts',  // 智伦 - 沉稳男声
      speed: 0.95,
      pitch: -2,
      description: '沉稳有力，适合美漫、超级英雄题材',
    },
    emotionSpeedMap: {
      '爽': 1.25,
      '燃': 1.3,
      '虐': 0.85,
      '平静': 0.95,
      '紧张': 1.2,
      '甜': 1.0,
      '压抑': 0.8,
      '震惊': 1.0,
    },
    emotionPitchMap: {
      '爽': 3,
      '燃': 5,
      '虐': -4,
      '平静': -1,
      '紧张': 2,
      '甜': 1,
      '压抑': -3,
      '震惊': 0,
    },
  },

  // ==================== 写实风格 (realistic) ====================
  // 适用：现实题材、都市情感
  '写实风格': {
    narration: {
      voiceType: 'zh_male_qingchun_moon_bigtts',  // 青春男声（都市现代风配置）
      speed: 1.0,
      pitch: 0,
      description: '自然亲切，适合现实、都市题材',
    },
    emotionSpeedMap: {
      '爽': 1.15,
      '燃': 1.2,
      '虐': 0.85,
      '平静': 1.0,
      '紧张': 1.1,
      '甜': 1.05,
      '压抑': 0.85,
      '震惊': 1.0,
    },
    emotionPitchMap: {
      '爽': 2,
      '燃': 3,
      '虐': -3,
      '平静': 0,
      '紧张': 1,
      '甜': 2,
      '压抑': -2,
      '震惊': 0,
    },
  },
};

/**
 * 默认预设（当风格不匹配时使用）
 */
export const DEFAULT_VOICE_PRESET: StyleVoicePreset = {
  narration: {
    voiceType: 'zh_male_zhilun_moon_bigtts',
    speed: 1.0,
    pitch: 0,
    description: '默认音色',
  },
  emotionSpeedMap: {
    '爽': 1.2,
    '燃': 1.25,
    '虐': 0.85,
    '平静': 1.0,
    '紧张': 1.15,
    '甜': 1.05,
    '压抑': 0.85,
    '震惊': 1.0,
  },
  emotionPitchMap: {
    '爽': 2,
    '燃': 3,
    '虐': -3,
    '平静': 0,
    '紧张': 1,
    '甜': 2,
    '压抑': -2,
    '震惊': 0,
  },
};

/**
 * 根据风格和情绪获取音色配置
 *
 * @param styleCategory 艺术风格
 * @param emotion 情绪标签
 * @returns 音色配置
 */
export function getVoiceConfigForStyleAndEmotion(
  styleCategory: string,
  emotion?: string
): {
  voiceType: string;
  speed: number;
  pitch: number;
} {
  const preset = STYLE_VOICE_PRESETS[styleCategory] || DEFAULT_VOICE_PRESET;

  let speed = preset.narration.speed;
  let pitch = preset.narration.pitch;

  if (emotion) {
    // 根据情绪调整语速
    if (preset.emotionSpeedMap?.[emotion]) {
      speed *= preset.emotionSpeedMap[emotion];
    }
    // 根据情绪调整音调
    if (preset.emotionPitchMap?.[emotion]) {
      pitch += preset.emotionPitchMap[emotion];
    }
  }

  return {
    voiceType: preset.narration.voiceType,
    speed,
    pitch,
  };
}

/**
 * 根据风格获取基础语速倍率
 *
 * @param styleCategory 艺术风格
 * @param emotion 情绪标签
 * @returns 语速倍率
 */
export function getSpeedForStyleAndEmotion(
  styleCategory: string,
  emotion?: string
): number {
  const preset = STYLE_VOICE_PRESETS[styleCategory] || DEFAULT_VOICE_PRESET;

  let speed = preset.narration.speed;

  if (emotion && preset.emotionSpeedMap?.[emotion]) {
    speed *= preset.emotionSpeedMap[emotion];
  }

  return speed;
}

/**
 * 根据风格获取基础音调偏移
 *
 * @param styleCategory 艺术风格
 * @param emotion 情绪标签
 * @returns 音调偏移
 */
export function getPitchForStyleAndEmotion(
  styleCategory: string,
  emotion?: string
): number {
  const preset = STYLE_VOICE_PRESETS[styleCategory] || DEFAULT_VOICE_PRESET;

  let pitch = preset.narration.pitch;

  if (emotion && preset.emotionPitchMap?.[emotion]) {
    pitch += preset.emotionPitchMap[emotion];
  }

  return pitch;
}

/**
 * 获取所有可用的风格预设名称
 *
 * @returns 风格名称数组
 */
export function getAvailableStyles(): string[] {
  return Object.keys(STYLE_VOICE_PRESETS);
}
