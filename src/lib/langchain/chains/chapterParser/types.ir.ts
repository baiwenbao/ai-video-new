/**
 * Intermediate Representation (IR) - 中间表示层
 *
 * 设计原则：
 * 1. 分层清晰：实体→剧本→调度→镜头→提示词，每层职责单一
 * 2. 数据流动：下层依赖上层，不可跨层引用
 * 3. 可组合性：每层可独立生成、缓存、复用
 *
 * 层级说明：
 * - EntityLayer: 角色、环境等实体定义（跨集复用）
 * - ScriptLayer: 纯文本层（台词、旁白）
 * - BlockingLayer: 舞台调度层（谁在哪里、朝向哪）
 * - CinematographyLayer: 镜头层（视角、运镜、景别）
 * - PromptLayer: 提示词层（AI 绘画/视频关键词）
 */

import { z } from 'zod';

// ==================== 实体层（Entity Layer） ====================

/**
 * 角色视觉特征
 */
export const VisualTraitsSchema = z.object({
  appearance: z.string().describe('外貌描述'),
  ageApparent: z.string().describe('显化年龄'),
  distinctiveFeatures: z.array(z.string()).describe('显著特征列表'),
  temperament: z.string().describe('气质'),
});

/**
 * 角色实体
 */
export const CharacterEntitySchema = z.object({
  name: z.string().describe('角色名称'),
  description: z.string().describe('角色描述'),
  traits: z.array(z.string()).optional().describe('性格特点'),
  role: z.enum(['protagonist', 'supporting', 'minor', 'antagonist']).optional().describe('角色类型'),
  visualTraits: VisualTraitsSchema.optional().describe('视觉特征'),
  basePrompt: z.string().optional().describe('角色基准图提示词（三视图）'),
});

/**
 * 环境实体
 */
export const EnvironmentEntitySchema = z.object({
  name: z.string().describe('环境名称'),
  description: z.string().describe('环境描述'),
  environmentPrompt: z.string().optional().describe('场景概念图提示词'),
});

/**
 * 实体层输出
 */
export const EntityLayerSchema = z.object({
  characters: z.array(CharacterEntitySchema).describe('角色列表'),
  environments: z.array(EnvironmentEntitySchema).describe('环境列表'),
});

// ==================== 剧本层（Script Layer） ====================

/**
 * 情绪类型
 */
export const EmotionTypeSchema = z.enum([
  'tension',    // 紧张
  'calm',       // 平静
  'anger',      // 愤怒
  'sadness',    // 悲伤
  'joy',        // 喜悦
  'fear',       // 恐惧
  'surprise',   // 惊讶
  'determination', // 坚定
]);

/**
 * 节奏类型
 */
export const PaceTypeSchema = z.enum(['slow', 'normal', 'fast']);

/**
 * 剧本行类型
 */
export const ScriptLineTypeSchema = z.enum([
  'narration',  // 旁白/叙述
  'dialogue',   // 对话
  'action',     // 动作描写
  'transition', // 转场
]);

/**
 * 情绪标注
 */
export const EmotionAnnotationSchema = z.object({
  type: EmotionTypeSchema.describe('情绪类型'),
  intensity: z.number().min(0).max(10).describe('情绪强度（0-10）'),
  pace: PaceTypeSchema.describe('节奏控制'),
  ttsSpeed: z.number().min(0.5).max(2.0).describe('TTS 语速建议'),
  motionIntensity: z.enum(['low', 'medium', 'high']).describe('运镜强度建议'),
  reason: z.string().optional().describe('判断理由'),
});

/**
 * 剧本行（纯文本层）
 */
export const ScriptLineSchema = z.object({
  index: z.number().describe('行号，从 0 开始'),
  type: ScriptLineTypeSchema.describe('行类型'),
  text: z.string().describe('文案原文'),
  speaker: z.string().nullable().optional().describe('说话人（对话类型）'),
  emotion: EmotionAnnotationSchema.optional().describe('情绪标注'),
});

/**
 * 剧本层输出
 */
export const ScriptLayerSchema = z.object({
  lines: z.array(ScriptLineSchema).describe('剧本行列表'),
  overallMood: z.string().describe('整体情绪基调'),
  climax: z.object({
    startIndex: z.number().describe('高潮起始行号'),
    endIndex: z.number().describe('高潮结束行号'),
  }).optional().describe('情绪高潮区间'),
});

// ==================== 调度层（Blocking Layer） ====================

/**
 * 舞台调度：角色位置
 */
export const CharacterBlockingSchema = z.object({
  name: z.string().describe('角色名称'),
  position: z.string().describe('位置描述，如"祠堂中央"、"牌位前"'),
  orientation: z.string().describe('朝向描述，如"面向祖先牌位"、"背对门口"'),
  pose: z.string().describe('姿势，如"站立"、"跪坐"、"奔跑"'),
});

/**
 * 舞台调度：空间布局
 */
export const SpatialLayoutSchema = z.object({
  environmentName: z.string().describe('环境名称'),
  description: z.string().describe('空间布局描述（谁在哪里、朝向哪、环境什么样）'),
  lighting: z.object({
    source: z.string().describe('光源来源，如"烛光"、"月光"、"高窗自然光"'),
    type: z.string().describe('光源类型，如"侧光"、"逆光"、"漫射光"'),
    mood: z.string().describe('光影氛围，如"昏暗"、"戏剧性"、"温暖"'),
  }).optional().describe('光影设定'),
  characters: z.array(CharacterBlockingSchema).describe('角色位置布局'),
});

/**
 * 调度单元（对应一个叙事单元）
 */
export const BlockingUnitSchema = z.object({
  id: z.number().describe('单元 ID，从 0 开始'),
  scriptLineIndices: z.array(z.number()).describe('关联的剧本行号（可多行合并）'),
  spatialLayout: SpatialLayoutSchema.describe('空间布局'),
});

/**
 * 调度层输出
 */
export const BlockingLayerSchema = z.object({
  units: z.array(BlockingUnitSchema).describe('调度单元列表'),
});

// ==================== 镜头层（Cinematography Layer） ====================

/**
 * 景别类型
 */
export const ShotTypeSchema = z.enum([
  'extreme_closeup',  // 极特写
  'closeup',          // 近景
  'medium_closeup',   // 中近景
  'medium',           // 中景
  'medium_full',      // 中全景
  'full',             // 全景
  'long',             // 远景
]);

/**
 * 视角类型
 */
export const POVTypeSchema = z.enum(['first_person', 'third_person', 'god_eye', 'over_shoulder']);

/**
 * 运镜类型（精简为核心 6 种）
 */
export const MotionTypeSchema = z.enum([
  'static',       // 静止（对话/情绪定格）
  'slow_pan',     // 慢平移（环境展示/过渡）
  'push_in',      // 推进（紧张/聚焦）
  'pull_out',     // 拉远（揭示/结束）
  'dynamic',      // 动态（战斗/追逐）
  'shake',        // 震动（爆发/冲击）
]);

/**
 * 子镜头
 */
export const ShotSchema = z.object({
  shotIndex: z.number().describe('子镜头序号，从 0 开始'),
  type: z.enum(['speaker', 'listener', 'detail', 'environment', 'transition']).describe('镜头类型'),

  // 内容
  characterNames: z.array(z.string()).optional().describe('画面中可见角色名称列表'),
  environmentName: z.string().optional().describe('环境基准名称'),
  characterState: z.object({
    pose: z.string().describe('姿势，如"站立"、"跪坐"、"奔跑"'),
    expression: z.string().describe('表情，如"严肃"、"惊讶"、"微笑"'),
    gaze: z.string().describe('视线方向，如"直视前方"、"看向牌位"、"侧目"'),
  }).optional().describe('角色状态（可选，无角色时不需要）'),

  // 视觉
  visual: z.object({
    pov: POVTypeSchema.describe('视角类型'),
    shotType: ShotTypeSchema.describe('景别'),
    description: z.string().describe('画面内容描述（含视角前缀）'),
    lighting: z.string().describe('光影描述'),
  }).describe('视觉信息'),

  // 运镜
  motion: MotionTypeSchema.describe('运镜类型'),

  // 时长
  durationWeight: z.number().min(0.1).max(1).describe('时长权重（0.1-1.0）'),
  estimatedDuration: z.number().min(300).max(15000).optional().describe('预估时长（毫秒）'),

  // 音频
  lipSyncText: z.string().nullable().optional().describe('口型同步文本（对话场景）'),
  soundEffect: z.string().nullable().optional().describe('音效描述'),
});

/**
 * 镜头单元（对应一个调度单元）
 */
export const CinematographyUnitSchema = z.object({
  id: z.number().describe('单元 ID，与 BlockingUnit 对应'),
  blockingUnitId: z.number().describe('关联的调度单元 ID'),
  shots: z.array(ShotSchema).min(1).describe('子镜头列表'),
  totalDuration: z.number().min(1000).max(30000).describe('单元总时长（毫秒）'),
});

/**
 * 镜头层输出
 */
export const CinematographyLayerSchema = z.object({
  units: z.array(CinematographyUnitSchema).describe('镜头单元列表'),
  bgmPrompt: z.string().optional().describe('背景音乐提示词'),
});

// ==================== 提示词层（Prompt Layer） ====================

/**
 * 单个镜头的提示词
 */
export const ShotPromptSchema = z.object({
  shotIndex: z.number().describe('子镜头序号'),
  prompt: z.string().describe('AI 绘画提示词（中文）'),
  videoPrompt: z.string().describe('AI 视频提示词（中文，含运镜动态）'),
  shortPrompt: z.string().describe('精简版提示词（中文）'),
  motionTag: z.string().describe('动效指令（中文）'),
});

/**
 * 镜头单元的提示词
 */
export const UnitPromptSchema = z.object({
  unitId: z.number().describe('单元 ID'),
  cinematographyUnitId: z.number().describe('关联的镜头单元 ID'),
  shots: z.array(ShotPromptSchema).describe('子镜头提示词列表'),
});

/**
 * 提示词层输出
 */
export const PromptLayerSchema = z.object({
  units: z.array(UnitPromptSchema).describe('镜头单元提示词列表'),
});

// ==================== 完整 IR 结构 ====================

/**
 * 完整的中间表示（IR）
 *
 * 数据流：
 * EntityLayer → ScriptLayer → BlockingLayer → CinematographyLayer → PromptLayer
 */
export const ChapterIRSchema = z.object({
  // 元数据
  title: z.string().optional().describe('章节标题'),
  summary: z.string().optional().describe('章节摘要'),

  // 分层数据
  entities: EntityLayerSchema.describe('实体层'),
  script: ScriptLayerSchema.describe('剧本层'),
  blocking: BlockingLayerSchema.describe('调度层'),
  cinematography: CinematographyLayerSchema.describe('镜头层'),
  prompts: PromptLayerSchema.optional().describe('提示词层（可选，由镜头层生成）'),

  // 风格
  artStyle: z.string().optional().describe('艺术风格'),
});

// ==================== TypeScript 类型导出 ====================

// Stage 1 输出类型
export const TextUnderstandingOutputSchema = z.object({
  entities: EntityLayerSchema,
  script: ScriptLayerSchema,
});

export type VisualTraits = z.infer<typeof VisualTraitsSchema>;
export type CharacterEntity = z.infer<typeof CharacterEntitySchema>;
export type EnvironmentEntity = z.infer<typeof EnvironmentEntitySchema>;
export type EntityLayer = z.infer<typeof EntityLayerSchema>;
export type TextUnderstandingOutput = z.infer<typeof TextUnderstandingOutputSchema>;

export type EmotionType = z.infer<typeof EmotionTypeSchema>;
export type PaceType = z.infer<typeof PaceTypeSchema>;
export type ScriptLineType = z.infer<typeof ScriptLineTypeSchema>;
export type EmotionAnnotation = z.infer<typeof EmotionAnnotationSchema>;
export type ScriptLine = z.infer<typeof ScriptLineSchema>;
export type ScriptLayer = z.infer<typeof ScriptLayerSchema>;

export type CharacterBlocking = z.infer<typeof CharacterBlockingSchema>;
export type SpatialLayout = z.infer<typeof SpatialLayoutSchema>;
export type BlockingUnit = z.infer<typeof BlockingUnitSchema>;
export type BlockingLayer = z.infer<typeof BlockingLayerSchema>;

export type ShotType = z.infer<typeof ShotTypeSchema>;
export type POVType = z.infer<typeof POVTypeSchema>;
export type MotionType = z.infer<typeof MotionTypeSchema>;
export type Shot = z.infer<typeof ShotSchema>;
export type CinematographyUnit = z.infer<typeof CinematographyUnitSchema>;
export type CinematographyLayer = z.infer<typeof CinematographyLayerSchema>;

export type ShotPrompt = z.infer<typeof ShotPromptSchema>;
export type UnitPrompt = z.infer<typeof UnitPromptSchema>;
export type PromptLayer = z.infer<typeof PromptLayerSchema>;

export type ChapterIR = z.infer<typeof ChapterIRSchema>;

// Stage 2 输出类型
export const VisualTranslationOutputSchema = z.object({
  blocking: BlockingLayerSchema,
  cinematography: CinematographyLayerSchema,
  prompts: PromptLayerSchema,
});

export type VisualTranslationOutput = z.infer<typeof VisualTranslationOutputSchema>;
