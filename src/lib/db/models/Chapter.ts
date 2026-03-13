import mongoose, { Schema } from 'mongoose';
import { SceneSchema, IScene } from './Scene';
import type { ProcessProgress } from '@/lib/utils/progress';
import type { ParseProgress } from '@/types/domain/chapter';

/**
 * v7.1.0 - 无状态设计：通过字段检测判断章节进度
 *
 * 字段检测规则：
 * - 待处理：scenes.length === 0
 * - 已解析：scenes.length > 0
 * - 角色已确认：scenes.length > 0 且新角色已生成
 * - 音频已确认：audio.narrationPath 存在
 * - 已完成：assets.videoPath 存在
 * - 错误：error 字段存在
 */
export interface IChapter {
  id: string;
  order: number;
  title: string;
  novelContent: string;
  scenes: IScene[];
  audio: {
    narrationPath?: string;
    duration?: number;
    backgroundMusicPath?: string;
    backgroundMusicVolume?: number;
  };
  metadata?: {
    chapterType?: 'shuangwen' | 'battle' | 'romance';  // 章节类型（用于情绪曲线）
    viralScenes?: number[];  // 名场面场景索引
    openingHook?: string;  // 开场钩子文本
    bgmPrompt?: string;  // 背景音乐提示词
  };
  error?: {
    step: string;
    message: string;
    timestamp?: Date;
  };
  parseProgress?: ParseProgress;
  processingProgress?: ProcessProgress;
  assets: {
    videoPath?: string;
    videoUrl?: string;
    timeline?: {
      start: number;
      end: number;
    };
  };
  createdAt: Date;
  updatedAt: Date;
}

const ChapterAudioSchema = new Schema(
  {
    narrationPath: String,
    duration: Number,
    backgroundMusicPath: String,
    backgroundMusicVolume: { type: Number, default: 0.3 },
  },
  { _id: false }
);

const ChapterAssetsSchema = new Schema(
  {
    videoPath: String,
    videoUrl: String,
    timeline: {
      start: Number,
      end: Number,
    },
  },
  { _id: false }
);

const ChapterErrorSchema = new Schema(
  {
    step: String,
    message: String,
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const ProcessProgressSchema = new Schema(
  {
    currentScene: { type: Number, required: true },
    totalScenes: { type: Number, required: true },
    currentStep: {
      type: String,
      enum: ['parseChapter', 'generateCharacterReferences', 'generateNarration', 'generateCharacterDialogues', 'processScene', 'computeTimeline', 'render'],
      required: true,
    },
    startedAt: { type: Date, required: true },
    lastUpdatedAt: { type: Date },
  },
  { _id: false }
);

const ParseStepSchema = new Schema(
  {
    name: {
      type: String,
      enum: ['parse_script', 'split_scenes', 'generate_characters', 'synthesize_narration'],
      required: true,
    },
    status: {
      type: String,
      enum: ['pending', 'in_progress', 'completed', 'error'],
      required: true,
    },
    error: String,
    completedAt: Date,
  },
  { _id: false }
);

const ParseProgressSchema = new Schema(
  {
    steps: [ParseStepSchema],
    currentStep: {
      type: String,
      enum: ['parse_script', 'split_scenes', 'generate_characters', 'synthesize_narration', null],
    },
    startedAt: Date,
    completedAt: Date,
  },
  { _id: false }
);

const ChapterMetadataSchema = new Schema(
  {
    chapterType: {
      type: String,
      enum: ['shuangwen', 'battle', 'romance'],
      default: 'shuangwen',
    },
    viralScenes: [Number],  // 名场面场景索引
    openingHook: String,  // 开场钩子文本
    bgmPrompt: String, // 背景音乐提示词
  },
  { _id: false }
);

export const ChapterSchema = new Schema<IChapter>(
  {
    id: { type: String, required: true },
    order: { type: Number, required: true, index: true },
    title: { type: String, required: true },
    novelContent: { type: String, required: true },
    scenes: [SceneSchema],
    audio: { type: ChapterAudioSchema, default: {} },
    metadata: { type: ChapterMetadataSchema, default: {} },
    error: ChapterErrorSchema,
    parseProgress: ParseProgressSchema,
    processingProgress: ProcessProgressSchema,
    assets: { type: ChapterAssetsSchema, default: {} },
  },
  { timestamps: true, _id: false }
);

// 避免 Next.js 热更新时重复编译模型
if (mongoose.models.Chapter) {
  delete mongoose.models.Chapter;
}
export const Chapter = mongoose.model<IChapter>('Chapter', ChapterSchema);
