/**
 * 结构化图片生成提示词
 * 
 * 设计原则：
 * 1. 模块化：将提示词分解为独立的语义模块
 * 2. 优先级：按重要性排序（主体 > 细节 > 风格 > 质量）
 * 3. 一致性：明确的角色一致性指令
 * 4. 可读性：使用清晰的标签和格式
 */

// ==================== 类型定义 ====================

/**
 * 角色提示词结构（用于角色参考图生成）
 */
export interface StructuredCharacterPrompt {
  // 主体描述（必需）
  subject: string;        // "黑发黑眸的中国古风青年"
  
  // 外貌细节（增强一致性）
  facialFeatures: string;  // "面容清秀，眉宇间有英气"
  hairstyle: string;       // "黑色短发，刘海微分"
  
  // 服装与配饰
  outfit: string;          // "青色道袍，腰间挂着玉佩"
  accessories?: string;    // "腰间玉佩，黑色布鞋"
  
  // 姿态与表情
  pose: string;            // "正面肖像，直立"
  expression: string;      // "表情平静，眼神坚毅"
  
  // 风格与质量
  style: string;           // "动漫风格，赛璐璐上色"
  quality: string;         // "高清细节，专业摄影，8K"
  
  // 光影与构图
  lighting: string;        // "柔和正面光，清晰面部"
  composition: string;     // "半身像，居中构图"
}

/**
 * 场景中的角色描述
 */
export interface SceneCharacterPrompt {
  name: string;
  position: string;       // 位置（前景/中景/背景）
  pose: string;           // 姿态动作
  expression: string;     // 表情
  outfit?: string;        // 服装（可选，默认使用角色参考图）
}

/**
 * 环境描述
 */
export interface EnvironmentPrompt {
  name: string;
  description: string;    // 详细描述（建筑风格、色彩、光影等）
  timeOfDay?: string;     // 时间（清晨/黄昏/夜晚）
  weather?: string;       // 天气（晴天/雨天/雪天）
}

/**
 * 构图配置（图片是静态的，不需要运镜）
 */
export interface CompositionConfig {
  shotType: string;       // 镜头类型（全景/中景/近景/特写）
  angle: string;          // 拍摄角度（平视/俯视/仰视/鸟瞰）
  depthOfField?: string;  // 景深（浅景深/深景深）
}

/**
 * 场景提示词结构（用于场景图生成）
 */
export interface StructuredScenePrompt {
  // 环境（优先级最高）
  environment: EnvironmentPrompt;
  
  // 场景主体
  scene: {
    description: string;    // 场景视觉描述
    keyElements: string[];  // 关键元素列表
  };
  
  // 角色列表
  characters: SceneCharacterPrompt[];
  
  // 构图与运镜
  composition: CompositionConfig;
  
  // 风格与质量
  style: {
    artStyle: string;       // 艺术风格（日漫/国漫/美漫）
    renderingStyle: string; // 渲染风格（赛璐璐/厚涂/水彩）
    quality: string;        // 质量标签
  };
  
  // 光影效果
  lighting: {
    type: string;           // 光源类型（自然光/室内光/混合光）
    effects: string[];      // 光影效果（丁达尔效应/体积光/轮廓光）
    mood: string;           // 光影氛围（温暖/阴冷/神秘）
  };
}

// ==================== 提示词构建器 ====================

/**
 * 构建角色参考图提示词
 */
export function buildCharacterPrompt(structured: StructuredCharacterPrompt): string {
  const parts: string[] = [];
  
  // 1. 主体描述（最重要）
  parts.push(`【主体】${structured.subject}`);
  
  // 2. 外貌细节
  parts.push(`【外貌】${structured.facialFeatures}，${structured.hairstyle}`);
  
  // 3. 服装与配饰
  const outfitParts = [structured.outfit];
  if (structured.accessories) {
    outfitParts.push(structured.accessories);
  }
  parts.push(`【服装】${outfitParts.join('，')}`);
  
  // 4. 姿态与表情
  parts.push(`【姿态】${structured.pose}，${structured.expression}`);
  
  // 5. 风格与质量
  parts.push(`【风格】${structured.style}`);
  parts.push(`【质量】${structured.quality}`);
  
  // 6. 光影与构图
  parts.push(`【光影】${structured.lighting}`);
  parts.push(`【构图】${structured.composition}`);
  
  return parts.join('\n');
}

/**
 * 构建场景图提示词
 */
export function buildScenePrompt(
  structured: StructuredScenePrompt,
  characterNames: string[]
): string {
  const parts: string[] = [];
  
  // 1. 环境描述（优先级最高）
  const env = structured.environment;
  const envHeader = env.timeOfDay || env.weather
    ? `【环境】${env.name}（${[env.timeOfDay, env.weather].filter(Boolean).join('，')}）`
    : `【环境】${env.name}`;
  
  parts.push(envHeader);
  parts.push(env.description);
  
  // 2. 场景主体
  parts.push(`\n【场景】${structured.scene.description}`);
  if (structured.scene.keyElements.length > 0) {
    parts.push(`关键元素：${structured.scene.keyElements.join('、')}`);
  }
  
  // 3. 角色列表（带一致性指令）
  if (structured.characters.length > 0) {
    parts.push('\n【角色】');
    for (const char of structured.characters) {
      const charParts = [
        `${char.name}（${char.position}）`,
        `${char.pose}`,
        `${char.expression}`
      ];
      if (char.outfit) {
        charParts.push(char.outfit);
      }
      parts.push(`  - ${charParts.join('，')}`);
    }
    
    // 角色一致性指令
    if (characterNames.length > 0) {
      parts.push(`\n【角色一致性要求】`);
      parts.push(`  保持${characterNames.join('、')}的外貌特征、服装风格、配饰与角色参考图一致`);
      parts.push(`  仅根据场景需要调整姿态和表情`);
    }
  }
  
  // 4. 构图
  const comp = structured.composition;
  parts.push(`\n【构图】${comp.shotType}，${comp.angle}`);
  if (comp.depthOfField) {
    parts.push(`景深：${comp.depthOfField}`);
  }
  
  // 5. 光影效果
  const light = structured.lighting;
  parts.push(`\n【光影】${light.type}，${light.mood}`);
  if (light.effects.length > 0) {
    parts.push(`效果：${light.effects.join('、')}`);
  }
  
  // 6. 风格与质量
  const style = structured.style;
  parts.push(`\n【风格】${style.artStyle}，${style.renderingStyle}`);
  parts.push(`【质量】${style.quality}`);
  
  return parts.join('\n');
}

/**
 * 将非结构化输入转换为结构化场景提示词
 */
export function createStructuredScenePrompt(
  sceneDescription: string,
  environment?: { name: string; description: string },
  characterNames: string[] = [],
  _motionType: string = 'static',  // 保留参数兼容，但不再使用（图片是静态的）
  artStyle: string = '动漫风格'
): StructuredScenePrompt {
  return {
    environment: environment
      ? {
          name: environment.name,
          description: environment.description,
        }
      : {
          name: '通用场景',
          description: sceneDescription,
        },

    scene: {
      description: sceneDescription,
      keyElements: [],
    },

    characters: characterNames.map(name => ({
      name,
      position: '中景',
      pose: '自然站立',
      expression: '自然表情',
    })),

    composition: {
      shotType: '中景',
      angle: '平视',
    },

    style: {
      artStyle,
      renderingStyle: '赛璐璐上色',
      quality: '高清细节，8K 分辨率，专业级品质',
    },

    lighting: {
      type: '自然光',
      effects: ['丁达尔效应'],
      mood: '温暖明亮',
    },
  };
}

/**
 * 生成负面提示词
 */
export function buildNegativePrompt(
  baseNegative: string,
  options?: {
    forCharacter?: boolean;
    forScene?: boolean;
    extraKeywords?: string[];
  }
): string {
  const commonNegative = [
    '模糊', '低质量', '变形',
    '多余的手指', '肢体扭曲', '比例失调',
    '水印', '签名', '文字',
  ];
  
  const characterNegative = options?.forCharacter ? [
    '面部不对称', '眼睛大小不一', '嘴巴扭曲',
    '头发穿模', '服装破损',
  ] : [];
  
  const sceneNegative = options?.forScene ? [
    '透视错误', '建筑扭曲', '不合理的阴影',
    '色彩断层', '过度饱和',
  ] : [];
  
  const extraNegative = options?.extraKeywords || [];
  
  const allNegative = [
    baseNegative,
    ...commonNegative,
    ...characterNegative,
    ...sceneNegative,
    ...extraNegative,
  ].filter(Boolean);
  
  return allNegative.join('，');
}
