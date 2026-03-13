/**
 * Render 模块类型定义
 */

// v7.2.0 新增：分镜类型
export type SceneType = 'narration' | 'dialogue' | 'action' | 'transition';

/**
 * 场景渲染输入
 *
 * 分场景混合方案：
 * - 每个场景独立混合旁白 + 角色音
 * - 角色音时间是相对于裁剪后的旁白开始
 *
 * v7.2.0 优化：支持对话分镜的口型同步
 */
export interface SceneRenderInput {
  sceneId: string;
  sceneType?: SceneType;  // v7.2.0 新增：分镜类型
  videoPath: string;
  narrationPath?: string;
  characterAudioPaths?: { characterId: string; path: string; startMs: number; endMs: number }[];
  sfxAudioPaths?: { path: string; startMs: number; endMs: number }[];
  duration: number;
  startTime: number;
  narrationTrimStart?: number;  // 旁白裁剪起始时间（毫秒）
  narrationTrimDuration?: number;  // 旁白裁剪后的时长（毫秒）
  // v7.2.0 新增：对话分镜专用字段
  dialogueScene?: {
    characterName: string;
    dialogueText: string;
    expression: string;
    lipSyncPrompt?: string;  // 口型提示词
  };
}

/**
 * 渲染配置
 */
export interface RenderConfig {
  outputPath: string;
  width?: number;
  height?: number;
  fps?: number;
  videoBitrate?: string;
  audioBitrate?: string;
  watermarkPath?: string;
  watermarkPosition?: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' | 'center';
  watermarkOpacity?: number;
  backgroundMusicPath?: string;
  backgroundMusicVolume?: number;
  subtitlePath?: string;
  format?: 'mp4' | 'webm' | 'mov';
  timeout?: number;
}

/**
 * 渲染进度回调
 */
export type RenderProgressCallback = (progress: number, message: string) => void;

/**
 * 视频信息
 */
export interface VideoInfo {
  duration: number;
  width: number;
  height: number;
  fps: number;
  codec: string;
  bitrate: number;
}
