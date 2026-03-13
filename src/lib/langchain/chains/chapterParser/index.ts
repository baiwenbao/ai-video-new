// 统一导出文件 - chapterParser 模块

import { type ParsedChapter } from './types';
import { parseChapterSteps, mergeStepsToParsedChapter } from './orchestrator';
import type { Character, Environment } from './0_1-mergedElementsCopywriting';

// ==================== 类型定义 ====================

/** 章节解析器输入类型 */
export interface ChapterParserInput {
  novelContent: string;
  characterLibrary?: string;
  environmentLibrary?: string;
  artStyle?: string;
  existingCharacters?: Character[];
  existingEnvironments?: Environment[];
  onProgress?: (msg: string) => void;
}

// ==================== 主要 API ====================

/**
 * 解析单章节（4 个 Agent 流程 - 增强版）
 * Agent 0（元素提取）：小说 → 角色 + 环境
 * Agent 1（文案）：小说 → 分句文案（保持原文视角）
 * Agent 1.5（情绪分析）：文案 → 情绪标签 + 节奏控制
 * Agent 2（导演）：文案 + 情绪 → 分镜 + shots（含反应镜头）
 * Agent 3（画面）：分镜 → AI 绘画提示词
 */
export async function parseChapter(input: ChapterParserInput): Promise<ParsedChapter> {
  // 使用同步文件写入确保日志被记录
  const fs = require('fs');
  const path = require('path');
  const logFile = path.join(process.cwd(), 'parse-llm.log');
  const ts = new Date().toISOString();

  fs.appendFileSync(logFile, `[${ts}] [parseChapter/index] Starting parseChapter...\n`);
  fs.appendFileSync(logFile, `[${ts}] [parseChapter/index] novelContentLength: ${input.novelContent?.length || 0}\n`);

  const steps = await parseChapterSteps(input);

  fs.appendFileSync(logFile, `[${ts}] [parseChapter/index] parseChapterSteps completed\n`);

  const result = mergeStepsToParsedChapter(steps);

  fs.appendFileSync(logFile, `[${ts}] [parseChapter/index] mergeStepsToParsedChapter completed\n`);

  return result;
}

/**
 * 批量解析多章节
 */
export async function parseMultipleChapters(
  inputs: Array<ChapterParserInput>,
): Promise<ParsedChapter[]> {
  return Promise.all(
    inputs.map(input => parseChapter(input))
  );
}


// ==================== 流程编排 ====================

export {
  parseChapterSteps,
  mergeStepsToParsedChapter,
} from './orchestrator';

// ==================== V2 重构版（两阶段流水线） ====================

export {
  parseChapterV2,
  irToParsedChapter,
  type ChapterParserV2Input,
} from './orchestrator.v2';

// ==================== V2 中间表示（IR）类型 ====================

export type {
  ChapterIR,
  EntityLayer,
  ScriptLayer,
  BlockingLayer,
  CinematographyLayer,
  PromptLayer,
  CharacterEntity,
  EnvironmentEntity,
  ScriptLine,
  EmotionAnnotation,
  BlockingUnit,
  SpatialLayout,
  CharacterBlocking,
  CinematographyUnit,
  Shot,
  ShotPrompt,
  UnitPrompt,
} from './types.ir';

export {
  ChapterIRSchema,
  VisualTraitsSchema,
  CharacterEntitySchema,
  EnvironmentEntitySchema,
  ScriptLineSchema,
  EmotionAnnotationSchema,
  BlockingUnitSchema,
  SpatialLayoutSchema,
  CharacterBlockingSchema,
  CinematographyUnitSchema,
  ShotSchema,
  ShotPromptSchema,
  UnitPromptSchema,
} from './types.ir';

// ==================== Agent 模块 ====================


// Agent 1: 文案
// export {
//   generateCopywriting,
//   copywritingChain,
//   type CopywritingResult,
// } from './1-copywriting';

// Agent 1.5: 情绪分析
export {
  analyzeEmotions,
  emotionAnalysisChain,
  type EmotionAnalysisOutput,
  type EmotionalScene,
  type EmotionType,
  type PaceType,
  type MotionIntensity,
} from './1_5-emotionAnalysis';

// Agent 2: 导演
export {
  generateDirectorScript,
  directorChain,
  type DirectorScript,
  type Scene as DirectorScene,
  type SceneType,
  type MotionType,
  type ShotType,
} from './2-director';

// Agent 3: 画面
export {
  generateImagePrompts,
  imagePromptChain,
  type ImagePrompt,
  type ImagePromptsOutput,
} from './3-imagePrompt';


// ==================== 工具和配置 ====================

export { estimateDuration, type QualityLevel, QUALITY_CONFIG } from './utils';

// ==================== 基础类型 ====================

export {
  // Schemas
  SceneShotSchema,
  SceneSchema,
  ParsedChapterSchema,
  // Types
  type ParsedChapter,
  type Character,
  type Environment,
  type Scene as ParsedScene,
  type SceneShot,
} from './types';
