// 场景相关领域类型
import type { SceneCharacterRef, CharacterPiece } from './character';

export type MotionType =
  | 'zoom_in'
  | 'zoom_out'
  | 'pan_left'
  | 'pan_right'
  | 'pan_up'
  | 'pan_down'
  | 'static'
  | 'slow_pan'
  | 'dynamic';

// v7.2.0 新增：分镜类型
export type SceneType = 'narration' | 'dialogue' | 'monologue' | 'action' | 'transition';


/**
 * v8.0.0 新增：分镜镜头（嵌套在 Scene 内）
 * 1 Scene = N Shots，保留同一段台词的镜头切换关系
 */
export interface SceneShot {
  shotIndex: number;                    // 镜头在 Scene 内的序号
  type: 'speaker' | 'listener' | 'detail' | 'environment' | 'transition';  // 镜头类型
  characterNames?: string[];            // 关联角色名列表（主要+次要角色）
  environmentName?: string;             // 环境名（参考基准）
  characterState?: {                    // 角色状态
    pose: string;
    expression: string;
    gaze: string;
  };
  visual: SceneVisual;                  // 每个 shot 有独立的视觉配置
  motionType: MotionType;               // 运镜方式
  durationWeight?: number;              // v8.2.0 新增：时长权重（0.1-1.0），用于分配 Scene 总时长
  estimatedDuration: number;            // 预估时长（ms）
  actualDuration?: number;              // 实际时长（秒）
  lipSyncText?: string;                 // 口型同步文本
  soundEffect?: string;                 // 音效描述
  soundEffectAudioPath?: string;        // 生成的音效路径
  soundEffectDuration?: number;         // 生成的音效时长 (ms)
  assets?: SceneAssets;                 // 每个 shot 独立的资源
}

/**
 * 场景视觉配置
 */
export interface SceneVisual {
  prompt: string;                  // 场景视觉描述（用于生成图片）
  videoPrompt?: string;            // 视频提示词（用于生成视频，从 prompt 生成）
  motionType: MotionType;          // 运镜方式
  referenceImages?: SceneReferenceImage[]; // 参考图配置（用于人物一致性）
}

export interface SceneReferenceImage {
  characterName: string;           // 关联的角色名称
  imageUrl: string;                // 参考图 URL
  weight?: number;                 // 参考权重 0-1，默认 0.8
}

export interface SoundEffect {
  effect: string;                  // 音效描述
  name?: string;                   // 音效名称
  description?: string;            // 音效描述
  timing?: number;                 // 相对于场景开始的时间 (ms)
}

export interface SceneAudio {
  narrationRange: [number, number]; // 旁白在章节音频中的 [start, end] (ms)
  characterPieces: CharacterPiece[];
  bufferTime: number;               // 呼吸感缓冲时间，默认 0ms（无缓冲设计）
}

export interface SceneTimeline {
  finalStart: number;              // 在章节内的开始时间 (ms)
  finalEnd: number;                // 在章节内的结束时间 (ms)
  globalStart?: number;            // 在全集内的开始时间 (ms)
  globalEnd?: number;              // 在全集内的结束时间 (ms)
}

export interface SceneAssets {
  // 图片资源
  imagePath?: string;              // 本地存储路径（兼容字段）
  imageUrl?: string;               // 图片访问 URL

  // 视频资源
  videoPath?: string;              // 本地存储路径（兼容字段）
  videoUrl?: string;               // 视频访问 URL

  // 音频资源
  audioUrl?: string;

  // 视频生成任务相关字段
  videoTaskId?: string;            // 火山引擎视频生成任务 ID
  videoStatus?: 'pending' | 'running' | 'completed' | 'failed';  // 视频生成状态（兼容字段）

  // 统一状态字段（新增，推荐使用）
  status?: 'empty' | 'image_only' | 'video_completed' | 'failed';  // 整体资源状态

  // 质量检查
  qualityIssues?: string[];        // 图片/视频质量问题列表
}

export interface Scene {
  id: string;
  order: number;                   // 分镜顺序（章节内）
  globalOrder?: number;            // 全局顺序（跨章节）

  // 旁白信息（Scene 级别，服务于所有 shots）
  narration?: {
    text: string;
    pov: 'first_person' | 'third_person';  // 叙事视角
    audioPath?: string;            // 旁白音频路径
    estimatedDuration: number;     // 估算时长 (ms)
    actualDuration?: number;       // 实际 TTS 时长 (ms)
  };

  // v8.0.0 核心改动：嵌套 shots 结构（1 Scene = N Shots）
  shots: SceneShot[];              // 镜头列表

  // v8.1.0 新增：场景空间布局（解决 shots 不连贯问题）
  spatialLayout?: string;          // 场景空间布局描述：谁在哪里、朝向哪、环境什么样

  // v7.2.0 新增：分镜类型
  sceneType?: SceneType;

  // 情绪字段（新增）
  emotion?: {
    type: string;        // 情绪类型：tension, calm, anger, sadness...
    intensity: number;   // 情绪强度 0-1
  };

  // 场景级别的信息
  environment?: { name: string; description: string };

  // 角色引用（引用 characterLibrary）
  characters: SceneCharacterRef[];
  soundEffects?: SoundEffect[];    // 音效列表（可选）

  // 时间轴和资源
  audio: SceneAudio;
  timeline: SceneTimeline;
  assets: SceneAssets;

  // v8.2.0 核心改动：Scene 总时长根据字数预估
  totalDuration: number;           // 场景总时长 (ms)，根据文案字数计算：旁白 150ms/字，对话 300ms/字

  sceneEnvironmentId?: string;
}

export type SceneCreateInput = Omit<Scene, 'id' | 'assets' | 'timeline' | 'totalDuration'> & {
  shots: SceneShot[];  // 创建时必须提供 shots
};
export type SceneUpdateInput = Partial<SceneCreateInput>;

export interface SceneBatchInput {
  scenes: SceneCreateInput[];
}

export interface SceneParseResult {
  success: boolean;
  scenes: Scene[];
  errors?: string[];
}
