import type { MotionType } from '@/lib/volcengine/prompts/videoPrompt';

/**
 * 情绪曲线设计器
 *
 * 基于网文节奏理论，设计每章的情绪起伏
 * 标准爽文结构：压抑 → 小爽 → 大压抑 → 爆发 → 余韵
 */

export interface EmotionPoint {
  sceneIndex: number;
  emotion: string;  // 爽/虐/甜/燃/平静/压抑
  intensity: number;  // 1-10
  duration: number;  // 秒
}

export interface EmotionCurve {
  points: EmotionPoint[];
  peakIndexes: number[];  // 情绪峰值位置（适合做高潮）
  climaxIndex: number;  // 最高潮位置
}

/**
 * 情绪类型对应的运镜方式
 */
export const EMOTION_MOTION_MAP: Record<string, MotionType> = {
  '压抑': 'static',
  '平静': 'static',
  '小爽': 'zoom_in',
  '爽': 'dynamic',
  '燃': 'dynamic',
  '虐': 'slow_pan',
  '甜': 'slow_pan',
  '紧张': 'zoom_in',
  '震惊': 'zoom_in',
};

/**
 * 情绪类型对应的语速倍率
 */
export const EMOTION_SPEED_MAP: Record<string, number> = {
  '压抑': 0.85,
  '平静': 1.0,
  '小爽': 1.1,
  '爽': 1.2,
  '燃': 1.25,
  '虐': 0.85,
  '甜': 1.05,
  '紧张': 1.15,
  '震惊': 1.0,
};

/**
 * 情绪类型对应的缓冲时间（毫秒）
 */
export const EMOTION_BUFFER_MAP: Record<string, number> = {
  '压抑': 300,
  '平静': 200,
  '小爽': 400,
  '爽': 500,
  '燃': 500,
  '虐': 400,
  '甜': 300,
  '紧张': 400,
  '震惊': 500,
};

/**
 * 标准爽文情绪曲线
 *
 * 结构：压抑 → 小爽 → 大压抑 → 爆发 → 余韵
 *
 * @param sceneCount 场景数量
 * @returns 情绪曲线
 */
export function designStandardShuangwenCurve(sceneCount: number): EmotionCurve {
  const points: EmotionPoint[] = [];

  if (sceneCount < 3) {
    // 场景太少，简化处理
    return {
      points: [
        {
          sceneIndex: 0,
          emotion: '平静',
          intensity: 5,
          duration: 20,
        },
        {
          sceneIndex: sceneCount - 1,
          emotion: '爽',
          intensity: 8,
          duration: 30,
        },
      ],
      peakIndexes: [sceneCount - 1],
      climaxIndex: sceneCount - 1,
    };
  }

  // 第 1 幕：压抑 (10-20% 进度)
  points.push({
    sceneIndex: 0,
    emotion: '压抑',
    intensity: 3,
    duration: 15,
  });

  // 第 2 幕：小爽 (20-40% 进度)
  const smallPeakIndex = Math.floor(sceneCount * 0.3);
  points.push({
    sceneIndex: smallPeakIndex,
    emotion: '小爽',
    intensity: 6,
    duration: 20,
  });

  // 第 3 幕：大压抑 (40-60% 进度)
  const lowPointIndex = Math.floor(sceneCount * 0.5);
  points.push({
    sceneIndex: lowPointIndex,
    emotion: '虐',
    intensity: 7,
    duration: 25,
  });

  // 第 4 幕：爆发 (60-80% 进度) - 高潮
  const climaxIndex = Math.floor(sceneCount * 0.7);
  points.push({
    sceneIndex: climaxIndex,
    emotion: '爽',
    intensity: 10,
    duration: 30,
  });

  // 第 5 幕：余韵 (80-100% 进度)
  points.push({
    sceneIndex: sceneCount - 1,
    emotion: '平静',
    intensity: 5,
    duration: 15,
  });

  return {
    points,
    peakIndexes: [smallPeakIndex, climaxIndex],
    climaxIndex,
  };
}

/**
 * 热血战斗向情绪曲线
 *
 * 结构：平静 → 挑衅 → 小压抑 → 爆发 → 碾压
 *
 * @param sceneCount 场景数量
 * @returns 情绪曲线
 */
export function designBattleCurve(sceneCount: number): EmotionCurve {
  const points: EmotionPoint[] = [];

  if (sceneCount < 3) {
    return designStandardShuangwenCurve(sceneCount);
  }

  // 第 1 幕：平静 (0-20%)
  points.push({
    sceneIndex: 0,
    emotion: '平静',
    intensity: 4,
    duration: 15,
  });

  // 第 2 幕：挑衅 (20-40%)
  points.push({
    sceneIndex: Math.floor(sceneCount * 0.25),
    emotion: '紧张',
    intensity: 6,
    duration: 20,
  });

  // 第 3 幕：小压抑 (40-50%)
  points.push({
    sceneIndex: Math.floor(sceneCount * 0.45),
    emotion: '压抑',
    intensity: 5,
    duration: 15,
  });

  // 第 4 幕：爆发 (50-80%) - 高潮
  const climaxIndex = Math.floor(sceneCount * 0.65);
  points.push({
    sceneIndex: climaxIndex,
    emotion: '燃',
    intensity: 10,
    duration: 35,
  });

  // 第 5 幕：碾压 (80-100%)
  points.push({
    sceneIndex: sceneCount - 1,
    emotion: '爽',
    intensity: 9,
    duration: 20,
  });

  return {
    points,
    peakIndexes: [climaxIndex],
    climaxIndex,
  };
}

/**
 * 恋爱甜宠向情绪曲线
 *
 * 结构：平静 → 相遇 → 甜蜜 → 小误会 → 大团圆
 *
 * @param sceneCount 场景数量
 * @returns 情绪曲线
 */
export function designRomanceCurve(sceneCount: number): EmotionCurve {
  const points: EmotionPoint[] = [];

  if (sceneCount < 3) {
    return designStandardShuangwenCurve(sceneCount);
  }

  // 第 1 幕：平静 (0-20%)
  points.push({
    sceneIndex: 0,
    emotion: '平静',
    intensity: 4,
    duration: 15,
  });

  // 第 2 幕：相遇 (20-40%)
  points.push({
    sceneIndex: Math.floor(sceneCount * 0.3),
    emotion: '甜',
    intensity: 7,
    duration: 25,
  });

  // 第 3 幕：小误会 (40-60%)
  points.push({
    sceneIndex: Math.floor(sceneCount * 0.5),
    emotion: '虐',
    intensity: 5,
    duration: 20,
  });

  // 第 4 幕：大团圆 (60-80%) - 高潮
  const climaxIndex = Math.floor(sceneCount * 0.7);
  points.push({
    sceneIndex: climaxIndex,
    emotion: '甜',
    intensity: 9,
    duration: 30,
  });

  // 第 5 幕：余韵 (80-100%)
  points.push({
    sceneIndex: sceneCount - 1,
    emotion: '平静',
    intensity: 6,
    duration: 15,
  });

  return {
    points,
    peakIndexes: [Math.floor(sceneCount * 0.3), climaxIndex],
    climaxIndex,
  };
}

/**
 * 根据情绪曲线优化场景参数
 *
 * @param scene 场景对象
 * @param emotionPoint 情绪点
 * @returns 优化后的场景
 */
export function optimizeSceneForEmotion<T extends { visual?: { motionType?: MotionType }; audio?: { bufferTime?: number } }>(
  scene: T,
  emotionPoint: EmotionPoint
): T {
  const result = { ...scene };

  // 根据情绪调整运镜
  const motionType = EMOTION_MOTION_MAP[emotionPoint.emotion] || 'static';
  if (result.visual) {
    result.visual = {
      ...result.visual,
      motionType,
    };
  }

  // 根据情绪调整时长/缓冲
  const bufferTime = EMOTION_BUFFER_MAP[emotionPoint.emotion] || 200;
  if (result.audio) {
    result.audio = {
      ...result.audio,
      bufferTime,
    };
  } else {
    result.audio = { bufferTime };
  }

  return result;
}

/**
 * 从场景中提取情绪标签
 *
 * @param scenePrompt 场景提示词
 * @returns 情绪标签
 */
export function extractEmotionFromPrompt(scenePrompt: string): string {
  const promptLower = scenePrompt.toLowerCase();

  // 爽/爆发
  if (promptLower.includes('爆发') || promptLower.includes('碾压') || promptLower.includes('胜利')) {
    return '爽';
  }

  // 燃/战斗
  if (promptLower.includes('战斗') || promptLower.includes('火焰') || promptLower.includes('热血')) {
    return '燃';
  }

  // 虐/悲伤
  if (promptLower.includes('悲伤') || promptLower.includes('哭泣') || promptLower.includes('死亡')) {
    return '虐';
  }

  // 甜/恋爱
  if (promptLower.includes('甜蜜') || promptLower.includes('恋爱') || promptLower.includes('微笑')) {
    return '甜';
  }

  // 紧张/冲突
  if (promptLower.includes('紧张') || promptLower.includes('冲突') || promptLower.includes('对峙')) {
    return '紧张';
  }

  // 震惊
  if (promptLower.includes('震惊') || promptLower.includes('惊讶') || promptLower.includes('瞳孔收缩')) {
    return '震惊';
  }

  // 压抑
  if (promptLower.includes('压抑') || promptLower.includes('阴沉') || promptLower.includes('低谷')) {
    return '压抑';
  }

  return '平静';
}

/**
 * 为整个章节生成情绪曲线
 *
 * @param sceneCount 场景数量
 * @param chapterType 章节类型（shuangwen/battle/romance）
 * @returns 情绪曲线
 */
export function designEmotionCurve(
  sceneCount: number,
  chapterType: 'shuangwen' | 'battle' | 'romance' = 'shuangwen'
): EmotionCurve {
  switch (chapterType) {
    case 'battle':
      return designBattleCurve(sceneCount);
    case 'romance':
      return designRomanceCurve(sceneCount);
    case 'shuangwen':
    default:
      return designStandardShuangwenCurve(sceneCount);
  }
}
