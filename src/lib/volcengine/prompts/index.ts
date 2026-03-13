/**
 * 提示词工具统一导出
 */

// 结构化视频提示词（六板块，推荐）
export {
  buildStructuredVideoPrompt,
  type StructuredPromptData,
} from './structuredVideoPrompt';

// 视频提示词基础库（情绪、动作、运镜、质感判断）
export {
  EMOTION_EFFECTS,
  SUBJECT_ACTIONS,
  MOTION_DESCRIPTIONS,
  determineTextureOrientation,
  suggestMotionByTexture,
  buildRichVideoPrompt,
  buildNegativePrompt,
  buildDouyinOptimizedPrompt,
  buildBilibiliOptimizedPrompt,
  type MotionType,
  type StylePromptConfig,
  type ContentType,
  type TargetPlatform,
} from './videoPrompt';

// 结构化图片提示词
export {
  buildCharacterPrompt as buildStructuredCharacterPrompt,
  buildScenePrompt as buildStructuredScenePrompt,
  buildNegativePrompt as buildStructuredNegativePrompt,
  createStructuredScenePrompt,
  type StructuredCharacterPrompt,
  type StructuredScenePrompt,
  type SceneCharacterPrompt,
  type EnvironmentPrompt,
  type CompositionConfig,
} from './structuredImagePrompt';

// 图生图提示词（角色一致性）
export {
  buildImageToImagePrompt,
  buildImageToImagePromptEnhanced,
  type CharacterProfile,
} from './image';
