import { z } from 'zod';

export const motionTypeSchema = z.enum(['zoom_in', 'zoom_out', 'pan_left', 'pan_right', 'static']);

export const visualSchema = z.object({
  prompt: z.string().min(1, '视觉提示词不能为空'),
  motionType: motionTypeSchema.optional(),
});

export const createSceneSchema = z.object({
  narration: z.string().min(1, '旁白内容不能为空'),
  visual: visualSchema,
  characters: z.array(z.object({
    name: z.string(),
    dialogue: z.string().optional(),
  })).optional(),
});

export const updateSceneSchema = createSceneSchema.partial();

export const updateTimelineSchema = z.object({
  scenes: z.array(z.object({
    id: z.string(),
    timeline: z.object({
      finalStart: z.number(),
      finalEnd: z.number(),
    }),
  })),
});

export type CreateSceneInput = z.infer<typeof createSceneSchema>;
export type UpdateSceneInput = z.infer<typeof updateSceneSchema>;
export type UpdateTimelineInput = z.infer<typeof updateTimelineSchema>;
