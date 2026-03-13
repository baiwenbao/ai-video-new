/**
 * Chapter Processor - 章节处理模块
 *
 * 负责处理章节从解析到渲染的完整工作流
 */

// 类型导出
export type {
  StepResult,
  EnvironmentsStepData,
  ParseStepData,
  CharactersStepData,
  AudioStepData,
  NarrationStepData,
  ScenesStepData,
  TimelineStepData,
  RenderStepData,
} from './types';

// 工具函数导出
export {
  getProjectAndChapter,
  saveProject,
} from './utils';

// 章节解析
export { parseChapter } from './chapterParser';

// 角色生成
export {
  generateCharacters,
  regenerateCharacterImage,
  regenerateCharacterVoice,
} from './characterGenerator';

// 角色确认（向后兼容）
export { confirmCharacters } from './narrationService';

// 音频生成（旁白 + 角色）
export {
  generateAudio,
  regenerateAudio,
} from './audioService';

// 环境生成
export { generateEnvironments, generateEnvironmentsInternal } from './environmentGenerator';

// 场景处理（基于字段检测，自动执行）
export {
  processScenes,
} from './sceneProcessor';

// 时间线生成
export { generateTimeline } from './timelineGenerator';

// 视频渲染
export { renderVideo } from './videoRenderer';
