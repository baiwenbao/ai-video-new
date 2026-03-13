/**
 * Render 服务 - 视频渲染模块
 * 
 * 负责 FFmpeg 视频处理、合成、特效添加等功能
 */

// 类型导出
export type {
  SceneRenderInput,
  RenderConfig,
  RenderProgressCallback,
  VideoInfo,
} from './types';

// 场景合成
export { composeScene } from './sceneComposer';

// 场景拼接
export { concatScenes } from './sceneConcatenator';

// 效果处理
export {
  addWatermark,
  addSubtitles,
  addBackgroundMusic,
} from './effects';

// 视频转换
export {
  adjustVideo,
  transcodeVideo,
} from './transformers';

// 工具函数
export {
  getVideoInfo,
  extractAudio,
  generateThumbnail,
} from './utils';

// 最终渲染
export { renderFinalVideo } from './renderFinalVideo';
