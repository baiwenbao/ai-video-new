import { z } from 'zod';

export const styleCategorySchema = z.enum([
  'anime',        // 日系动画
  'manhwa',       // 韩漫厚涂
  'xianxia',      // 国漫玄幻
  'new_chinese',  // 新国潮
  'comic',        // 美漫
  'realistic',    // 写实
]);

export const stylePromptConfigSchema = z.object({
  positive: z.string().min(1, '正向提示词不能为空'),
  negative: z.string().default(''),
  seed: z.number().optional(),
  guidanceScale: z.number().optional(),
});

export const createStyleSchema = z.object({
  name: z.string().min(1, '风格名称不能为空').max(50),
  description: z.string().max(200).optional(),
  category: styleCategorySchema,
  thumbnail: z.string().optional(),
  promptConfig: stylePromptConfigSchema,
  isDefault: z.boolean().optional(),
});

export const updateStyleSchema = z.object({
  name: z.string().min(1).max(50).optional(),
  description: z.string().max(200).optional(),
  category: styleCategorySchema.optional(),
  thumbnail: z.string().optional(),
  promptConfig: stylePromptConfigSchema.optional(),
  isDefault: z.boolean().optional(),
});
