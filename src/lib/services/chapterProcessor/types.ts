import type { Scene, PendingNarration } from '@/types';
import type { ParseStepResult } from '@/types/api';
import type { IProject } from '@/lib/db/models/Project';
import type { IChapter } from '@/lib/db/models/Chapter';

// 类型别名，保持向后兼容
export type StepResult<T> = ParseStepResult<T>;

/**
 * 环境生成步骤数据
 */
export interface EnvironmentsStepData {
  generatedEnvironments: string[];
}

/**
 * 章节解析步骤数据
 */
export interface ParseStepData {
  scenes: Scene[];
  newCharacterNames: string[];
  newEnvironmentNames?: string[];
}

/**
 * 角色生成步骤数据
 */
export interface CharactersStepData {
  generatedCharacters: string[];
}

/**
 * 音频生成步骤数据（旁白 + 角色）
 */
export interface AudioStepData {
  narrationPath: string;
  narrationDuration: number;
  sceneTimestamps: Array<{ sceneIndex: number; start: number; end: number }>;
  characterAudioCount: number;
}

/**
 * 旁白生成步骤数据（已废弃，保留用于向后兼容）
 * @deprecated 使用 AudioStepData 替代
 */
export interface NarrationStepData {
  pendingNarration: PendingNarration;
  sceneTimestamps: Array<{ sceneIndex: number; start: number; end: number }>;
}

/**
 * 场景处理步骤数据（v7.0.0 - 基于字段检测）
 */
export interface ScenesStepData {
  processedScenes: number;
  totalScenes: number;
  generatedImages?: number;      // 生成的图片数量
  generatedVideos?: number;      // 生成的视频数量
  skip?: boolean;                // 是否跳过（所有场景已处理）
  message?: string;              // 返回消息
}

/**
 * 时间线生成步骤数据
 */
export interface TimelineStepData {
  scenes: Scene[];
}

/**
 * 视频渲染步骤数据
 */
export interface RenderStepData {
  videoUrl: string;
}

/**
 * 内部步骤数据类型（不导出）
 */
export interface ChapterProcessContext {
  project: IProject;
  chapter: IChapter;
  chapterIndex: number;
}
