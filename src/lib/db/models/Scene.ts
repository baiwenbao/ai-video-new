import mongoose, { Schema, Document } from 'mongoose';

// v7.2.0 新增：分镜类型
export type SceneType = 'narration' | 'dialogue' | 'action' | 'transition' | 'monologue';


export interface IScene extends Document {
  id: string;
  order: number;
  sceneEnvironmentId?: string;
  globalOrder?: number;
  // v7.2.0 新增：分镜类型
  sceneType: SceneType;
  // v8.0.0 改造：narration 改为对象（支持文本、视角、时长）
  narration: {
    text: string;
    pov: 'first_person' | 'third_person';
    estimatedDuration: number;
    actualDuration?: number;
  } | string;  // 向后兼容：允许字符串

  // v8.1.0 新增：场景空间布局（解决 shots 不连贯问题）
  spatialLayout?: string;

  // v8.0.0 核心改动：嵌套 shots 结构（1 Scene = N Shots）
  shots?: {
    shotIndex: number;
    type: 'speaker' | 'listener' | 'detail' | 'environment' | 'transition';
    characterNames?: string[];
    environmentName?: string;
    characterState?: { pose: string; expression: string; gaze: string };
    visual: {
      prompt: string;
      videoPrompt?: string;
      motionType?: string;
      referenceImages?: { id: string; url: string; description?: string }[];
    };
    motionType: string;
    estimatedDuration: number;
    actualDuration?: number;
    lipSyncText?: string;
    soundEffect?: string;
    soundEffectAudioPath?: string;
    soundEffectDuration?: number;
    assets?: {
      imagePath?: string;
      videoPath?: string;
      imageUrl?: string;
      videoUrl?: string;
      audioUrl?: string;
      videoTaskId?: string;
      videoStatus?: string;
      qualityIssues?: string[];
    };
  }[];
  // v8.0.0: 场景总时长 (ms)
  totalDuration?: number;
  // v7.2.0 保留 characters 字段用于向后兼容
  characters: { name: string; dialogue?: string; expression?: string; pose?: string }[];

  soundEffects: { effect: string; timing?: number }[];
  audio: {
    narrationRange?: [number, number];
    characterPieces: {
      name: string;
      path: string;
      duration: number;
      startTime?: number;
      endTime?: number;  // v7.2.0 新增：结束时间
    }[];
    bufferTime: number;
  };
  timeline: {
    finalStart: number;
    finalEnd: number;
    globalStart?: number;
    globalEnd?: number;
    audioStart?: number;  // v7.2.0 新增：音频起点 (ms)
    audioEnd?: number;    // v7.2.0 新增：音频终点 (ms)
    duration?: number;    // v7.2.0 新增：持续时间 (ms)
  };
  assets: {
    imagePath?: string;
    imageUrl?: string;
    videoPath?: string;
    videoUrl?: string;
    audioUrl?: string;
    videoTaskId?: string;
    videoStatus?: string;
    qualityIssues?: string[];  // 爆款优化：图片质量检查
    // 统一状态字段（新增）
    status?: 'empty' | 'image_only' | 'video_completed' | 'failed';
  };
}


const SoundEffectSchema = new Schema(
  {
    effect: { type: String, required: true },
    timing: Number,
  },
  { _id: false }
);

const CharacterPieceSchema = new Schema(
  {
    name: String,
    path: String,
    duration: Number,
    startTime: { type: Number, default: 0 },  // 在场景中的开始时间 (ms)
    endTime: Number,  // v7.2.0 新增：在场景中的结束时间 (ms)
  },
  { _id: false }
);


const TimelineSchema = new Schema(
  {
    finalStart: Number,
    finalEnd: Number,
    globalStart: Number,
    globalEnd: Number,
    audioStart: Number,  // v7.2.0 新增：音频起点 (ms)
    audioEnd: Number,    // v7.2.0 新增：音频终点 (ms)
    duration: Number,    // v7.2.0 新增：持续时间 (ms)
  },
  { _id: false }
);

const SceneAssetsSchema = new Schema(
  {
    // 图片资源
    imagePath: String,
    imageUrl: String,
    // 视频资源
    videoPath: String,
    videoUrl: String,
    // 音频资源
    audioUrl: String,
    // 视频生成任务相关字段
    videoTaskId: String,
    videoStatus: {
      type: String,
      enum: ['pending', 'running', 'completed', 'failed'],
      default: 'pending',
    },
    // 统一状态字段（新增，推荐使用）
    status: {
      type: String,
      enum: ['empty', 'image_only', 'video_completed', 'failed'],
      default: 'empty',
    },
    // 质量检查
    qualityIssues: [String],  // 质量问题列表
  },
  { _id: false }
);

// v8.0.0 新增：SceneShot Schema
const SceneShotSchema = new Schema(
  {
    shotIndex: { type: Number, required: true },
    type: { type: String, enum: ['speaker', 'listener', 'detail', 'environment', 'transition'], default: 'environment' },
    characterNames: [String],
    environmentName: String,
    characterState: {
      type: {
        pose: String,
        expression: String,
        gaze: String,
      },
      _id: false,
    },
    visual: {
      type: {
        prompt: { type: String, default: '' }, // 中文绘画提示词
        videoPrompt: String, // 中文视频提示词
        motionType: String,
        referenceImages: [{
          id: String,
          url: String,
          description: String,
          _id: false,
        }],
      },
      _id: false,
    },
    motionType: { type: String, default: 'static' },
    estimatedDuration: { type: Number, default: 2000 },
    actualDuration: Number,
    lipSyncText: String,
    soundEffect: String,
    soundEffectAudioPath: String,
    soundEffectDuration: Number,
    assets: { type: SceneAssetsSchema },
  },
  { _id: false }
);

const SceneAudioSchema = new Schema(
  {
    narrationRange: {
      type: [Number],
      validate: {
        validator: (v: number[] | undefined) => {
          if (!v || v.length === 0) return true; // 允许未设置或空数组
          return v.length === 2 && v[0] <= v[1];
        },
        message: 'narrationRange must be two numbers with start <= end',
      },
    },
    characterPieces: [CharacterPieceSchema],
    bufferTime: { type: Number, default: 300 },
  },
  { _id: false }
);

export const SceneSchema = new Schema<IScene>(
  {
    id: { type: String, required: true },
    order: { type: Number, required: true, index: true },
    globalOrder: Number,
    sceneEnvironmentId: { type: String, index: true },
    // v7.2.0 新增：分镜类型
    sceneType: {
      type: String,
      enum: ['narration', 'dialogue', 'action', 'transition', 'monologue'],
      default: 'narration',
    },
    // v8.0.0 改造：narration 改为对象（支持文本、视角、时长）
    narration: {
      text: { type: String, default: '' },
      pov: { type: String, enum: ['first_person', 'third_person'], required: true, default: 'third_person' },
      estimatedDuration: { type: Number, required: true, default: 0 },
      actualDuration: Number,
    },

    // v8.1.0 新增：场景空间布局（解决 shots 不连贯问题）
    spatialLayout: { type: String },

    soundEffects: [SoundEffectSchema],
    audio: { type: SceneAudioSchema, default: {} },
    timeline: { type: TimelineSchema, default: {} },
    assets: { type: SceneAssetsSchema, default: {} },
    // v8.0.0 核心改动：嵌套 shots
    shots: [SceneShotSchema],
    totalDuration: Number,
    // 因为历史兼容或是部分下游服务仍然需要查找 `scene.characters`，这里显式声明以防 Mongoose 拦截并抛弃该字段
    characters: [{
      name: String,
      dialogue: String,
      expression: String,
      pose: String,
    }],
  },
  { _id: false }
);

// 避免热更新时重复编译模型
if (mongoose.models.Scene) {
  delete mongoose.models.Scene;
}
export const Scene = mongoose.model<IScene>('Scene', SceneSchema);
