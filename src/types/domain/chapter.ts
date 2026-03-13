import { Scene } from './scene';

/**
 * v7.1.0 - 无状态设计：通过字段检测判断章节进度
 * 
 * 注意：ChapterStatus 类型已废弃，改用字段检测
 * 使用 computeChapterStatus() 函数计算状态
 * 
 * 字段检测规则：
 * - 待处理：scenes.length === 0
 * - 已解析：scenes.length > 0
 * - 角色已确认：scenes.length > 0 且新角色已生成
 * - 音频已确认：audio.narrationPath 存在
 * - 已完成：assets.videoPath 存在
 * - 错误：error 字段存在
 */

/**
 * @deprecated v7.1.0 - 已废弃，改用字段检测
 * 请使用 computeChapterStatus() 函数替代
 */
export type ChapterStatus =
  | 'pending'              // 待处理
  | 'parsing'              // 解析中（已废弃）
  | 'parsed'               // 解析完成
  | 'characters_generating'  // 生成角色中（已废弃）
  | 'characters_confirmed'   // 角色已确认
  | 'audio_generating'       // 生成音频中（已废弃）
  | 'audio_confirmed'        // 音频已确认
  | 'completed'            // 已完成
  | 'error';               // 错误

/**
 * 当前步骤（用于进度显示，不再用于控制按钮）
 */
export type CurrentStep =
  | 'characters'       // 角色
  | 'audio'            // 音频
  | 'render';          // 渲染（包含场景图、视频、时间线、渲染）

export type ProcessStepName =
  | 'parse'
  | 'characters'
  | 'audio'
  | 'render';

export type ParseStepName =
  | 'parse_script'
  | 'split_scenes'
  | 'generate_characters'
  | 'synthesize_narration';

/** 场景时间戳 */
export interface SceneTimestamp {
  sceneIndex: number;
  start: number;
  end: number;
}

/** 临时旁白数据 - 等待用户确认 */
export interface PendingNarration {
  path: string;
  duration: number;
  text: string;
  sceneTimestamps?: SceneTimestamp[];
}

export type ParseStepStatus = 'pending' | 'in_progress' | 'completed' | 'error';

export interface ParseStep {
  name: ParseStepName;
  status: ParseStepStatus;
  error?: string;
  completedAt?: Date;
}

export interface ParseProgress {
  steps: ParseStep[];
  currentStep: ParseStepName | null;
  startedAt?: Date;
  completedAt?: Date;
}

export function createInitialParseProgress(): ParseProgress {
  return {
    steps: [
      { name: 'parse_script', status: 'pending' },
      { name: 'split_scenes', status: 'pending' },
      { name: 'generate_characters', status: 'pending' },
      { name: 'synthesize_narration', status: 'pending' },
    ],
    currentStep: null,
  };
}

export function getParseStepLabel(step: ParseStepName): string {
  const labels: Record<ParseStepName, string> = {
    parse_script: '解析小说',
    split_scenes: '分镜拆分',
    generate_characters: '生成角色图片',
    synthesize_narration: '合成旁白音频',
  };
  return labels[step];
}

export interface Chapter {
  id: string;
  order: number;
  title: string;
  novelContent: string;
  scenes: Scene[];
  audio?: ChapterAudio;
  error?: ChapterError;
  assets?: ChapterAssets;
  parseProgress?: ParseProgress;
  createdAt: Date;
  updatedAt: Date;
}

export interface ChapterAudio {
  narrationPath?: string;
  duration?: number;
  backgroundMusicPath?: string;
  backgroundMusicVolume?: number;
}

export interface ChapterAssets {
  videoPath?: string;
  videoUrl?: string;
  timeline?: ChapterTimeline;
}

export interface ChapterTimeline {
  start: number;
  end: number;
}

export interface ChapterError {
  step: string;
  message: string;
  timestamp?: Date;
}

export interface ChapterCreateInput {
  title?: string;
  novelContent: string;
  order?: number;
}

export interface ChapterUpdateInput {
  title?: string;
  novelContent?: string;
  order?: number;
  error?: ChapterError;
  scenes?: Scene[];
  audio?: ChapterAudio;
  assets?: ChapterAssets;
}

export interface ChapterCreateResult {
  id: string;
  order: number;
  title: string;
}

export interface ChapterParseResult {
  success: boolean;
  scenes: Scene[];
  characters: string[];
  errors?: string[];
}
