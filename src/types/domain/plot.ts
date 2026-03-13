import { z } from 'zod';

// 情节边界类型
export const plotBoundaryTypeSchema = z.enum([
  'dialogue_start',
  'dialogue_end',
  'action_sequence',
  'emotion_peak',
  'scene_transition',
  'pov_change'
]);

export type PlotBoundaryType = z.infer<typeof plotBoundaryTypeSchema>;

// 情节边界定义
export interface PlotBoundary {
  type: PlotBoundaryType;
  position: number;      // 字符位置
  confidence: number;    // 置信度 0-1
}

export const plotBoundarySchema = z.object({
  type: plotBoundaryTypeSchema,
  position: z.number(),
  confidence: z.number().min(0).max(1),
});

// 旁白段落类型
export const povTypeSchema = z.enum(['first_person', 'third_person']);

export type PovType = z.infer<typeof povTypeSchema>;

export interface NarrationSegment {
  text: string;
  pov: PovType;          // 视角
  emotion: string;       // 情绪类型
  intensity: number;     // 情绪强度 0-1
  estimatedDuration: number; // 估算时长 (ms)
}

export const narrationSegmentSchema = z.object({
  text: z.string(),
  pov: povTypeSchema,
  emotion: z.string(),
  intensity: z.number().min(0).max(1),
  estimatedDuration: z.number(),
});

// 对话段落类型
export interface DialogueSegment {
  speaker: string;
  text: string;
  expression: string;
  emotion: string;
  start: number;
  end: number;
  estimatedDuration: number; // 估算时长 (ms)
}

export const dialogueSegmentSchema = z.object({
  speaker: z.string(),
  text: z.string(),
  expression: z.string(),
  emotion: z.string(),
  start: z.number(),
  end: z.number(),
  estimatedDuration: z.number(),
});

// 情节节奏类型
export const pacingTypeSchema = z.enum(['fast', 'slow', 'fast-slow-fast']);

export type PacingType = z.infer<typeof pacingTypeSchema>;

export interface PlotPacing {
  type: PacingType;
  peaks: number[];       // 情绪高峰位置
}

export const plotPacingSchema = z.object({
  type: pacingTypeSchema,
  peaks: z.array(z.number()),
});

// 完整情节分析结果
export interface PlotAnalysis {
  // 情节边界（拆分的依据）
  boundaries: PlotBoundary[];
  
  // 旁白段落（按边界自然分割）
  narrationSegments: NarrationSegment[];
  
  // 对话段落
  dialogueSegments: DialogueSegment[];
  
  // 情节节奏
  pacing: PlotPacing;
}

export const plotAnalysisSchema = z.object({
  boundaries: z.array(plotBoundarySchema),
  narrationSegments: z.array(narrationSegmentSchema),
  dialogueSegments: z.array(dialogueSegmentSchema),
  pacing: plotPacingSchema,
});

// 导出 Zod 类型推断的类型定义
export type PlotAnalysisInput = z.input<typeof plotAnalysisSchema>;
export type PlotAnalysisOutput = z.infer<typeof plotAnalysisSchema>;