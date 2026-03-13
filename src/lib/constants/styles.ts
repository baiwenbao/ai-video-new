/**
 * 艺术风格定义
 * 
 * @version 1.0.0 - 初始版本，包含 6 种风格定义
 * @author AI Video Team
 * @date 2026-02-28
 * 
 * 风格配置存储在代码中，而非数据库，以确保：
 * 1. 更好的版本控制
 * 2. 避免数据库查询开销
 * 3. 确保风格配置的一致性
 * 
 * 与数据库 Style 模型的 category 字段对应关系：
 * - manhwa: 韩漫厚涂风
 * - anime: 日系赛璐璐
 * - xianxia: 国漫玄幻风
 * - new_chinese: 新国潮韩漫风
 * - comic: 美漫风格
 * - realistic: 写实风格
 */

export type StyleCategory = 'manhwa' | 'anime' | 'xianxia' | 'new_chinese' | 'comic' | 'realistic';

/**
 * 风格 ID 常量
 * 避免硬编码字符串导致的拼写错误
 */
export const STYLE_IDS = {
  /** 韩漫厚涂风 - 爆款首选，适合爽文、复仇、逆袭题材 */
  MANHWA: 'manhwa-thick-painting',
  /** 日系赛璐璐 - 恋爱甜宠首选 */
  ANIME: 'anime-cell-shading',
  /** 国漫玄幻风 - 付费率高，适合修仙、玄幻题材 */
  XIANXIA: 'xianxia-fantasy',
  /** 新国潮韩漫风 - 差异化 IP */
  NEW_CHINESE: 'new-chinese-manhwa',
  /** 美漫风格 - 超级英雄、动作 */
  COMIC: 'american-comic',
  /** 写实风格 - 都市情感、现实题材 */
  REALISTIC: 'realistic',
} as const;

export interface StyleDefinition {
  id: string;
  name: string;
  description: string;
  category: StyleCategory;
  isDefault: boolean;
  promptConfig: {
    positive: string;
    negative: string;
    seed?: number;
    guidanceScale?: number;
  };
  voiceConfig?: {
    voiceType: string;
    speed: number;
    pitch: number;
    description: string;
  };
}

/**
 * 风格定义列表
 * 
 * 爆款风格优先级：
 * 1. 韩漫厚涂风 - 爆款首选，适合爽文、复仇、逆袭题材
 * 2. 国漫玄幻风 - 付费率高，适合修仙、玄幻题材
 * 3. 新国潮韩漫风 - 差异化 IP，适合悬疑惊悚
 * 4. 日系赛璐璐 - 恋爱甜宠首选
 * 5. 美漫风格 - 超级英雄、动作
 * 6. 写实风格 - 都市情感、现实题材
 */
export const STYLE_DEFINITIONS: readonly StyleDefinition[] = [
  // ==================== 韩漫厚涂风 (manhwa) ====================
  // 爆款首选：爽文、复仇、逆袭题材
  {
    id: 'manhwa-thick-painting',
    name: '韩漫厚涂风',
    description: '韩漫 Webtoon 风格，光影对比强烈，色彩饱和度高，适合爽文、复仇、逆袭题材（爆款首选）',
    category: 'manhwa',
    isDefault: true,
    promptConfig: {
      positive: `
        韩漫厚涂风格，Webtoon 美学
        戏剧性光影，强烈明暗对比，高饱和度色彩
        人物立体感强，2.5D 视觉效果
        电影级构图，精细角色设计
        8K 品质，杰作，爽文氛围
      `.trim(),
      negative: `
        真实照片，3D 渲染，低质量
        模糊，变形，扭曲，肢体扭曲
        面部不对称，比例失调
        暗淡色彩，低对比度，平涂
        水印，签名，文字，边框
        日系赛璐璐，平涂风格
      `.trim(),
      guidanceScale: 7.5,
    },
    voiceConfig: {
      voiceType: 'zh_male_zhilun_moon_bigtts',  // 智伦 - 沉稳男声
      speed: 0.95,
      pitch: -2,
      description: '沉稳有力，适合爽文、玄幻题材',
    },
  },

  // ==================== 日系赛璐璐 (anime) ====================
  // 恋爱甜宠首选：恋爱、日常、轻小说改编
  {
    id: 'anime-cell-shading',
    name: '日系赛璐璐',
    description: '典型日本动画风格，线条清晰，色彩平涂，适合恋爱、日常、轻小说改编',
    category: 'anime',
    isDefault: false,
    promptConfig: {
      positive: `
        日系动画风格，赛璐璐上色
        线条清晰简洁，色彩平涂，高饱和度
        大眼睛，精致五官，日系审美
        工作室吉卜力风格，精细背景
        8K 品质，杰作，专业级
      `.trim(),
      negative: `
        真实照片，3D 渲染，厚涂风格
        模糊，低质量，变形，扭曲
        肢体扭曲，比例失调
        暗淡色彩，过曝，欠曝
        水印，签名，文字，边框
        韩漫风格，美漫风格
      `.trim(),
      guidanceScale: 7.5,
    },
    voiceConfig: {
      voiceType: 'zh_female_tianmei_moon_bigtts',  // 甜美女声
      speed: 1.1,
      pitch: 2,
      description: '甜美可爱，适合恋爱、甜宠题材',
    },
  },

  // ==================== 国漫玄幻风 (xianxia) ====================
  // 付费率高：修仙、玄幻题材
  {
    id: 'xianxia-fantasy',
    name: '国漫玄幻风',
    description: '中国仙侠玄幻风格，古风服饰 + 现代审美，特效华丽，适合修仙、玄幻题材（付费率高）',
    category: 'xianxia',
    isDefault: false,
    promptConfig: {
      positive: `
        国漫玄幻风格，中国仙侠美学
        古风汉服，华丽服饰，精致铠甲武器
        魔法特效，剑气，阵法，法宝
        飘逸氛围，仙气缭绕
        电影级光影，史诗级构图
        8K 品质，杰作，修仙氛围
      `.trim(),
      negative: `
        真实照片，3D 渲染，现代服装
        模糊，低质量，变形，扭曲
        肢体扭曲，比例失调
        暗淡色彩，低对比度
        水印，签名，文字，边框
        日系风格，韩漫风格
      `.trim(),
      guidanceScale: 7.5,
    },
    voiceConfig: {
      voiceType: 'zh_male_zhilun_moon_bigtts',  // 智伦 - 沉稳男声
      speed: 0.85,
      pitch: -2,
      description: '古风韵味，厚重沉稳，适合仙侠、玄幻题材',
    },
  },

  // ==================== 新国潮韩漫风 (new_chinese) ====================
  // 差异化 IP：打造独特风格记忆点
  {
    id: 'new-chinese-manhwa',
    name: '新国潮韩漫风',
    description: '韩漫厚涂 + 中国水墨元素 + 现代色彩，差异化风格，适合打造 IP 记忆点',
    category: 'new_chinese',
    isDefault: false,
    promptConfig: {
      positive: `
        新国潮风格，韩漫厚涂 + 中国水墨融合
        戏剧性光影，强烈明暗对比
        水墨笔触元素，现代高饱和色彩
        古风服饰，现代审美
        电影级构图，艺术感强烈
        8K 品质，杰作，独特风格
      `.trim(),
      negative: `
        真实照片，3D 渲染，纯日系
        模糊，低质量，变形，扭曲
        肢体扭曲，比例失调
        暗淡色彩，低对比度，平涂
        水印，签名，文字，边框
        传统水墨，过于写实
      `.trim(),
      guidanceScale: 7.5,
    },
    voiceConfig: {
      voiceType: 'zh_male_zhilun_moon_bigtts',  // 智伦 - 沉稳男声
      speed: 0.9,
      pitch: -2,
      description: '沉稳有力，适合新国潮、差异化题材',
    },
  },

  // ==================== 美漫风格 (comic) ====================
  // 超级英雄、动作题材
  {
    id: 'american-comic',
    name: '美漫风格',
    description: '美国漫画风格，强烈的对比度和动态构图',
    category: 'comic',
    isDefault: false,
    promptConfig: {
      positive: `
        美漫风格，美式漫画美学
        粗线条轮廓，强烈对比度
        动态构图，鲜艳色彩
        超级英雄风格，力量感
        8K 品质，杰作
      `.trim(),
      negative: `
        日系动画，水彩，柔和阴影
        模糊，低质量，变形
        肢体扭曲，比例失调
        暗淡色彩，低对比度
        水印，签名，文字，边框
      `.trim(),
      guidanceScale: 7.5,
    },
    voiceConfig: {
      voiceType: 'zh_male_zhilun_moon_bigtts',  // 智伦 - 沉稳男声
      speed: 0.95,
      pitch: -2,
      description: '沉稳有力，适合美漫、超级英雄题材',
    },
  },

  // ==================== 写实风格 (realistic) ====================
  // 都市情感、现实题材
  {
    id: 'realistic',
    name: '写实风格',
    description: '逼真的写实绘画风格',
    category: 'realistic',
    isDefault: false,
    promptConfig: {
      positive: `
        照片级写实风格，精细细节
        自然光影，高质量
        8K 分辨率，专业摄影质感
        真实质感，电影级
      `.trim(),
      negative: `
        动漫，卡通，插画
        低质量，模糊，3D 渲染
        肢体扭曲，比例失调
        水印，签名，文字，边框
      `.trim(),
      guidanceScale: 7.5,
    },
    voiceConfig: {
      voiceType: 'zh_male_qingchun_moon_bigtts',  // 青春男声
      speed: 1.0,
      pitch: 0,
      description: '自然亲切，适合现实、都市题材',
    },
  },
] as const;

/**
 * 默认风格（韩漫厚涂风 - 爆款首选）
 */
export const DEFAULT_STYLE: StyleDefinition = STYLE_DEFINITIONS.find(s => s.isDefault)!;

/**
 * 根据 ID 获取风格定义
 * @param styleId 风格 ID
 * @returns 风格定义，未找到返回默认风格
 */
export function getStyleById(styleId?: string): StyleDefinition {
  if (!styleId) {
    return DEFAULT_STYLE;
  }
  
  const style = STYLE_DEFINITIONS.find(s => s.id === styleId);
  return style || DEFAULT_STYLE;
}

/**
 * 根据名称获取风格定义
 * @param styleName 风格名称
 * @returns 风格定义，未找到返回默认风格
 */
export function getStyleByName(styleName: string): StyleDefinition | undefined {
  return STYLE_DEFINITIONS.find(s => s.name === styleName);
}

/**
 * 根据分类获取风格定义列表
 * @param category 风格分类
 * @returns 风格定义数组
 */
export function getStylesByCategory(category: StyleCategory): StyleDefinition[] {
  return STYLE_DEFINITIONS.filter(s => s.category === category);
}

/**
 * 获取所有可用的风格定义
 * @returns 风格定义数组
 */
export function getAllStyles(): readonly StyleDefinition[] {
  return STYLE_DEFINITIONS;
}

/**
 * 获取所有可用的风格 ID 列表
 * @returns 风格 ID 数组
 */
export function getStyleIds(): string[] {
  return STYLE_DEFINITIONS.map(s => s.id);
}

/**
 * 获取所有可用的风格名称列表
 * @returns 风格名称数组
 */
export function getStyleNames(): string[] {
  return STYLE_DEFINITIONS.map(s => s.name);
}

/**
 * 验证风格 ID 是否有效
 * @param styleId 风格 ID
 * @returns 是否有效
 */
export function isValidStyleId(styleId: string): boolean {
  return STYLE_DEFINITIONS.some(s => s.id === styleId);
}

/**
 * 获取风格的音色配置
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

/**
 * 根据题材推荐风格
 * @param genre 题材类型
 * @returns 推荐的风格定义
 */
export function recommendStyleForGenre(genre: string): StyleDefinition {
  const genreLower = genre.toLowerCase();

  // 特殊组合优先匹配：都市情感 → 写实风格
  if (genreLower.includes('都市') && genreLower.includes('情感')) {
    return getStyleById(STYLE_IDS.REALISTIC);
  }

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
