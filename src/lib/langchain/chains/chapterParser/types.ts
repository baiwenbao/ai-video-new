import { z } from 'zod';

// 视觉特征 Schema（与 visualTraits.ts 保持一致）
const VisualTraitsSchema = z.object({
  appearance: z.string(),
  ageApparent: z.string(),
  distinctiveFeatures: z.array(z.string()),
  temperament: z.string(),
});

const CharacterSchema = z.object({
  name: z.string(),
  description: z.string(),
  traits: z.array(z.string()).optional(),
  role: z.enum(['protagonist', 'supporting', 'minor', 'antagonist']).optional(),
  // v7.1.0: 解析时生成视觉特征和生图提示词
  visualTraits: VisualTraitsSchema.optional(),
  basePrompt: z.string().optional(),
});

const EnvironmentSchema = z.object({
  name: z.string(),
  description: z.string(),
});


// v8.0.0 新增：分镜镜头 Schema（嵌套在 Scene 内）
const SceneShotSchema = z.object({
  shotIndex: z.number(),
  type: z.enum(['speaker', 'listener', 'detail', 'environment', 'transition']),
  characterNames: z.array(z.string()).optional(),
  environmentName: z.string().optional(),
  characterState: z.object({
    pose: z.string(),
    expression: z.string(),
    gaze: z.string(),
  }).optional(),
  visual: z.object({
    prompt: z.string(),
    videoPrompt: z.string().optional(), // 中文视频提示词
    motionType: z.enum(['static', 'slow_pan', 'zoom_in', 'zoom_out', 'pan_left', 'pan_right', 'dynamic']).optional(),
    pov: z.string().optional(), // 视角来源（用于检测第一/三人称）
  }),
  motionType: z.enum(['static', 'slow_pan', 'zoom_in', 'zoom_out', 'pan_left', 'pan_right', 'dynamic']),
  estimatedDuration: z.number().min(300).max(10000).optional(), // 毫秒 (ms)
  actualDuration: z.number().optional(), // 毫秒 (ms)
  lipSyncText: z.string().optional(),
  soundEffect: z.string().optional(),
});

const SceneSchema = z.object({
  sceneNumber: z.number(),
  // v7.2.0 新增：分镜类型（与 2-director.ts 保持一致）
  sceneType: z.enum(['dialogue', 'monologue', 'action', 'transition']).optional(),
  // v8.0.0 改造：narration 改为对象结构（向后兼容字符串）
  // v8.1.0 新增：场景空间布局（解决 shots 不连贯问题）
  spatialLayout: z.string(),
  narration: z.union([
    z.string(),  // 向后兼容：允许字符串
    z.object({
      text: z.string(),
      pov: z.enum(['first_person', 'third_person']),
      estimatedDuration: z.number(), // 毫秒 (ms)
      actualDuration: z.number().optional(), // 毫秒 (ms)
    })
  ]),  // 移除.optional()以匹配数据库模型要求

  // v8.0.0 核心改动：嵌套 shots 结构（1 Scene = N Shots）
  shots: z.array(SceneShotSchema).min(1),

  characters: z.array(z.object({
    name: z.string(),
    dialogue: z.string().optional(),
    action: z.string().optional(),
    expression: z.string().optional(),
  })),
  environment: z.union([EnvironmentSchema, z.string()]).transform((val) => {
    if (typeof val === 'string') {
      return { name: val, description: '' };
    }
    return val;
  }).optional(),
  soundEffects: z.array(z.string()).optional(),
  mood: z.string().optional(),
  // 新增：情绪分析字段（Agent 1.5）
  emotionIntensity: z.number().optional(),
  ttsSpeed: z.number().optional(),
});

const ParsedChapterSchema = z.object({
  title: z.string(),
  summary: z.string(),
  characters: z.array(CharacterSchema),
  environments: z.array(EnvironmentSchema),
  scenes: z.array(SceneSchema),
  // 新增：整体情绪信息（Agent 1.5）
  overallMood: z.string().optional(),
  climax: z.object({
    startScene: z.number(),
    endScene: z.number(),
  }).optional(),
  bgmPrompt: z.string().optional(),
});

export type ParsedChapter = z.infer<typeof ParsedChapterSchema>;
export type Character = z.infer<typeof CharacterSchema>;
export type Environment = z.infer<typeof EnvironmentSchema>;
export type Scene = z.infer<typeof SceneSchema>;
export type SceneShot = z.infer<typeof SceneShotSchema>;

export {
  VisualTraitsSchema,
  CharacterSchema,
  EnvironmentSchema,
  SceneShotSchema,
  SceneSchema,
  ParsedChapterSchema,
};
