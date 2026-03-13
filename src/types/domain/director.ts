import { z } from 'zod';

// 景别类型枚举
export const shotTypeSchema = z.enum([
  'extreme_closeup',    // 特写
  'closeup',           // 近景
  'medium_closeup',    // 中近景
  'medium',            // 中景
  'medium_full',       // 中全景
  'full',              // 全景
  'long',              // 远景
  'extreme_long'       // 大远景
]);

export type ShotType = z.infer<typeof shotTypeSchema>;

// 运镜类型枚举
export const motionTypeSchema = z.enum([
  'static',            // 静态
  'zoom_in',           // 推进
  'zoom_out',          // 拉远
  'slow_pan',          // 慢速平移
  'dynamic',           // 动态
  'tilt_up',           // 仰拍
  'tilt_down'          // 俯拍
]);

export type MotionType = z.infer<typeof motionTypeSchema>;

// 光影类型 - 字符串描述
export const lightingTypeSchema = z.string().describe('光影类型的字符串描述');

export type LightingType = z.infer<typeof lightingTypeSchema>;

// 导演注释类型定义
// v8.1.0 新增：motionTarget 运镜方向性
export interface DirectorNotes {
  // 章节 - 场景索引（用于关联场景和导演注释）
  sceneId: string;
  sceneNumber?: number;

  // 景别设计
  shotType: ShotType;  // extreme_closeup, closeup, medium, full...

  // 运镜设计
  motionType: MotionType;  // static, zoom_in, slow_pan...
  
  // B. 运镜方向性：视觉重心描述
  motionTarget?: string;  // "推向眼神"、"聚焦颤抖的手"

  // 表演指导
  expression: string;
  pose?: string;

  // 光影设计
  lighting: string;  // "高对比度侧光", "柔和平光"

  // 色彩设计
  colorPalette?: string;  // "冷色调", "暖色调"

  // 设计理由（用于调试）
  rationale: string;
}

// Zod schema 定义
export const directorNotesSchema = z.object({
  // 章节 - 场景索引（用于关联场景和导演注释）
  sceneId: z.string(),
  sceneNumber: z.number().optional(),

  // 景别设计
  shotType: shotTypeSchema,

  // 运镜设计
  motionType: motionTypeSchema,
  
  // B. 运镜方向性：视觉重心描述
  motionTarget: z.string().optional(),

  // 表演指导
  expression: z.string(),
  pose: z.string().optional(),

  // 光影设计
  lighting: z.string(),

  // 色彩设计
  colorPalette: z.string().optional(),

  // 设计理由（用于调试）
  rationale: z.string(),
});

// 导出类型
export type DirectorNotesInput = z.input<typeof directorNotesSchema>;
export type DirectorNotesOutput = z.infer<typeof directorNotesSchema>;
