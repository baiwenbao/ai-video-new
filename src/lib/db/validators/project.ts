import { z } from 'zod';

const chapterInputSchema = z.object({
  title: z.string().max(100).optional(),
  content: z.string().min(1, '章节内容不能为空').optional(),
  novelContent: z.string().min(1, '章节内容不能为空').optional(),
  order: z.number().int().min(1).optional(),
}).refine(data => data.content || data.novelContent, {
  message: '章节内容不能为空',
});

export const createProjectSchema = z.object({
  name: z.string()
    .min(1, '项目名称不能为空')
    .max(100, '项目名称不能超过100个字符'),
  description: z.string().max(500).optional(),
  novelContent: z.string().max(50000).optional(),
  chapters: z.array(chapterInputSchema).optional(),
  styleId: z.string().min(1, '必须选择画面风格'),
});

export const updateProjectSchema = createProjectSchema.partial();

export const updateProjectStatusSchema = z.object({
  status: z.enum(['draft', 'processing', 'completed', 'error']),
  error: z.object({
    step: z.string(),
    message: z.string(),
  }).optional(),
});

export type CreateProjectInput = z.infer<typeof createProjectSchema>;
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;
export type UpdateProjectStatusInput = z.infer<typeof updateProjectStatusSchema>;
export type ChapterInput = z.infer<typeof chapterInputSchema>;
