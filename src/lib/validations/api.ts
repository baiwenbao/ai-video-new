import { z } from 'zod';

export const generateVideoSchema = z.object({
  projectId: z.string().min(1, '项目ID不能为空'),
});

export const generateStatusSchema = z.object({
  taskId: z.string().min(1, '任务ID不能为空'),
});

export const projectCreateSchema = z.object({
  name: z.string().min(1, '项目名称不能为空').max(100, '项目名称过长'),
  description: z.string().max(500, '描述过长').optional(),
  novelContent: z.string().min(1, '小说内容不能为空'),
});

export const projectUpdateSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().max(500).optional(),
  status: z.union([
    z.literal('draft'),
    z.literal('processing'),
    z.literal('completed'),
    z.literal('error'),
  ]).optional(),
});

export const sceneCreateSchema = z.object({
  projectId: z.string().min(1),
  sceneData: z.object({}).passthrough(),
});

export type GenerateVideoInput = z.infer<typeof generateVideoSchema>;
export type GenerateStatusInput = z.infer<typeof generateStatusSchema>;
export type ProjectCreateInput = z.infer<typeof projectCreateSchema>;
export type ProjectUpdateInput = z.infer<typeof projectUpdateSchema>;
export type SceneCreateInput = z.infer<typeof sceneCreateSchema>;
