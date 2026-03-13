/**
 * 视频提示词增强器
 *
 * 构建丰富的视频生成提示词，包含运镜、动作、情绪特效等
 */

// 与 Scene 模型保持一致的 MotionType 定义
export type MotionType = 'static' | 'slow_pan' | 'zoom_in' | 'zoom_out' | 'pan_left' | 'pan_right' | 'pan_up' | 'pan_down' | 'dynamic';

export interface StylePromptConfig {
  positive?: string;   // 正面提示词（风格）
  negative?: string;   // 负面提示词
}

/**
 * 情绪特效库
 *
 * 为不同情绪匹配合适的视觉特效
 */
export const EMOTION_EFFECTS: Record<string, string> = {
  '爽': '爆炸特效，能量波动，强烈光影对比，冲击波，粒子飞散',
  '燃': '火焰特效，动态模糊，热血氛围，红色光效，燃烧气息',
  '虐': '阴雨氛围，冷色调，慢动作，雨滴特写，模糊背景，灰暗天空',
  '甜': '柔和光晕，暖色调，花瓣飘落，星光闪烁，粉色氛围',
  '紧张': '快速剪辑感，动态模糊，压迫感，暗色调',
  '震惊': '瞳孔收缩特写，周围人群反应，慢动作回放，镜头震动',
  '愤怒': '气息波动，拳头紧握，眉头紧皱，红色 aura',
  '压抑': '阴沉天空，低饱和度，狭窄构图，阴影重重',
  '平静': '自然光线，柔和色彩，稳定构图，微风拂过',
};

/**
 * 主体动作库
 *
 * 为不同场景匹配自然的主体动作
 */
export const SUBJECT_ACTIONS: Record<string, string> = {
  '站立': '自然站立，微风拂过衣摆，头发轻扬',
  '战斗': '战斗姿态，武器挥舞，闪避动作，肌肉紧绷',
  '施法': '双手结印，能量汇聚，光芒闪烁，专注表情',
  '对话': '口型微动，表情变化，手势配合，眼神交流',
  '行走': '自然行走，步伐稳健，身体轻微起伏',
  '奔跑': '快速奔跑，身体前倾，头发飞扬，动态模糊',
  '坐下': '自然坐姿，身体放松，手部动作',
  '躺下': '自然躺姿，表情放松，仰望天空',
  '拥抱': '温柔拥抱，表情幸福，暖色调',
  '战斗准备': '摆出战斗架势，气息凝聚，眼神锐利',
};

/**
 * 运镜方式描述库
 */
export const MOTION_DESCRIPTIONS: Record<MotionType, string> = {
  static: '固定镜头，画面稳定，细微动作',
  slow_pan: '镜头缓慢平移，展现环境细节',
  zoom_in: '镜头缓缓推进，聚焦主体表情',
  zoom_out: '镜头缓缓拉远，展现完整场景',
  pan_left: '镜头向左平移，跟随主体移动',
  pan_right: '镜头向右平移，跟随主体移动',
  pan_up: '镜头向上移动，展现高处细节',
  pan_down: '镜头向下移动，展现低处细节',
  dynamic: '动态运镜，电影感镜头运动，多角度切换',
};

/**
 * 构建丰富的视频提示词
 *
 * @param scenePrompt 基础场景提示词
 * @param motionType 运镜方式
 * @param emotionTag 情绪标签（可选）
 * @param styleConfig 风格配置（可选）
 * @returns 增强的视频提示词
 */
export function buildRichVideoPrompt(
  scenePrompt: string,
  motionType: MotionType,
  emotionTag?: string,
  styleConfig?: StylePromptConfig
): string {
  const components: string[] = [];

  // 1. 基础场景描述
  components.push(scenePrompt);

  // 2. 运镜方式
  const motionPrompt = MOTION_DESCRIPTIONS[motionType] || MOTION_DESCRIPTIONS.static;
  components.push(motionPrompt);

  // 3. 从场景描述中提取/匹配主体动作
  const subjectAction = extractSubjectAction(scenePrompt);
  if (subjectAction) {
    components.push(subjectAction);
  }

  // 4. 情绪特效
  if (emotionTag && EMOTION_EFFECTS[emotionTag]) {
    components.push(EMOTION_EFFECTS[emotionTag]);
  }

  // 5. 风格配置
  if (styleConfig?.positive) {
    components.push(styleConfig.positive);
  }

  // 组合所有组件
  return components.join(', ');
}

/**
 * 构建负面提示词
 *
 * @param emotionTag 情绪标签
 * @param styleConfig 风格配置
 * @returns 负面提示词
 */
export function buildNegativePrompt(
  emotionTag?: string,
  styleConfig?: StylePromptConfig
): string {
  const baseNegative = [
    '模糊',
    '失真',
    '变形',
    '低质量',
    '噪点',
    '过曝',
    '欠曝',
  ];

  // 根据情绪添加特定负面词
  if (emotionTag === '爽' || emotionTag === '燃') {
    baseNegative.push('静态感', '无动感');
  }

  if (emotionTag === '甜') {
    baseNegative.push('冷色调', '阴暗');
  }

  if (emotionTag === '虐') {
    baseNegative.push('明亮欢快', '高饱和度');
  }

  // 添加风格配置的负面词
  if (styleConfig?.negative) {
    baseNegative.push(styleConfig.negative);
  }

  return baseNegative.join(', ');
}

/**
 * 从场景提示词中提取主体动作
 *
 * @param scenePrompt 场景提示词
 * @returns 匹配的动作描述
 */
function extractSubjectAction(scenePrompt: string): string {
  const promptLower = scenePrompt.toLowerCase();

  for (const [keyword, action] of Object.entries(SUBJECT_ACTIONS)) {
    if (promptLower.includes(keyword.toLowerCase())) {
      return action;
    }
  }

  // 默认动作
  return '自然动作，细微表情变化';
}

/**
 * 为名场面生成特殊提示词
 *
 * @param viralScene 名场面信息
 * @param basePrompt 基础提示词
 * @returns 增强的名场面提示词
 */
export function buildViralScenePrompt(
  viralScene: {
    type: string;
    quote: string;
    visualDescription: string;
    emotionImpact: string;
  },
  basePrompt: string
): string {
  const typeEffects: Record<string, string> = {
    '打脸时刻': '强烈对比，前后反差，震惊表情，围观者反应',
    '装逼时刻': '强大气场，光芒四射，居高临下，王者风范',
    '深情时刻': '温柔眼神，特写镜头，暖色调，情感流露',
    '爆发时刻': '能量爆发，光芒万丈，气势磅礴，震撼场面',
    '反转时刻': '剧情反转，惊讶表情，镜头切换，戏剧性',
  };

  const effect = typeEffects[viralScene.type] || '';

  return [
    basePrompt,
    viralScene.visualDescription,
    effect,
    '电影级构图，戏剧性光影，高潮场面',
  ].filter(Boolean).join(', ');
}

/**
 * 为开场钩子生成提示词
 *
 * @param hook 钩子信息
 * @param basePrompt 基础提示词
 * @returns 开场提示词
 */
export function buildHookPrompt(
  hook: {
    hookType: string;
    visualDescription: string;
    soundEffect: string;
  },
  basePrompt: string
): string {
  const typeStyles: Record<string, string> = {
    '冲突开场': '紧张氛围，对峙构图，强烈对比',
    '悬念开场': '神秘氛围，局部特写，暗示性构图',
    '反转开场': '戏剧性构图，前后对比，意外感',
    '金句开场': '文字特效，哲理感，意境深远',
    '视觉冲击': '宏大场面，震撼构图，强烈视觉冲击',
  };

  const style = typeStyles[hook.hookType] || '';

  return [
    basePrompt,
    hook.visualDescription,
    style,
    '开场 3 秒，黄金构图，瞬间吸引注意力',
  ].filter(Boolean).join(', ');
}

/**
 * 获取适合抖音的提示词模板
 *
 * @param content 内容
 * @returns 抖音优化提示词
 */
export function buildDouyinOptimizedPrompt(content: string): string {
  // 从环境变量获取画面比例，默认为 9:16 竖屏
  const envAspectRatio = process.env.VIDEO_ASPECT_RATIO || '9:16';
  const aspectRatioDesc = envAspectRatio === '9:16'
    ? '竖屏构图，9:16 比例'
    : envAspectRatio === '3:4'
      ? '竖屏构图，3:4 比例'
      : '横屏构图，16:9 比例';

  return [
    content,
    aspectRatioDesc,
    '适合手机观看',
    '前 3 秒视觉冲击',
    '高饱和度，强对比',
    '抖音爆款风格',
  ].join(', ');
}

/**
 * 获取适合 B 站的提示词模板
 *
 * @param content 内容
 * @returns B 站优化提示词
 */
export function buildBilibiliOptimizedPrompt(content: string): string {
  // 从环境变量获取画面比例，默认为 16:9 横屏
  const envAspectRatio = process.env.VIDEO_ASPECT_RATIO || '16:9';
  const aspectRatioDesc = envAspectRatio === '9:16'
    ? '竖屏构图，9:16 比例'
    : envAspectRatio === '3:4'
      ? '竖屏构图，3:4 比例'
      : '横屏构图，16:9 比例';

  return [
    content,
    aspectRatioDesc,
    '电影感',
    '高质量画面',
    '细节丰富',
    'B 站精品风格',
  ].join(', ');
}
