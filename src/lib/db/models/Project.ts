import mongoose, { Schema, Document } from 'mongoose';
import { ChapterSchema, IChapter } from './Chapter';
import type { SceneEnvironment } from '@/types/domain/sceneEnvironment';
// Re-export IChapter for use in services
export type { IChapter } from './Chapter';

export type ProjectStatus = 'draft' | 'processing' | 'completed' | 'error';
export type CharacterType = 'protagonist' | 'major' | 'minor' | 'narrator';
export type OutputStrategy = 'per_chapter';  // 每章独立视频，不合并

export interface IProject extends Document {
  name: string;
  description?: string;
  status: ProjectStatus;
  chapters: IChapter[];
  chapterOrder: string[];
  characterLibrary: ICharacterProfile[];
  sceneEnvironmentLibrary: ISceneEnvironment[];
  settings: IProjectSettings;
  output: IProjectOutput;
  createdAt: Date;
  updatedAt: Date;
}

interface IVisualTraits {
  appearance: string;
  ageApparent: string;
  distinctiveFeatures: string[];
  temperament: string;
}

interface ICharacterReferenceImage {
  id: string;
  source: 'generated' | 'uploaded';
  url: string;
  isPrimary: boolean;
  description?: string;
  seed?: number;
  createdAt: Date;
}

interface ICharacterOutfit {
  name: string;
  description: string;
  referenceImage?: string;
}

interface ICharacterVisual {
  basePrompt: string;
  traits: IVisualTraits;
  referenceImages: ICharacterReferenceImage[];
  outfits: ICharacterOutfit[];
}

interface ICharacterMetadata {
  firstAppearance: number;
  appearanceCount: number;
  type: CharacterType;
  notes?: string;
}

interface ICharacterProfile {
  name: string;
  visual: ICharacterVisual;
  voice: {
    voiceType: string;
    name: string;
    speed?: number;
    pitch?: number;
  };
  metadata: ICharacterMetadata;
}

interface ISceneEnvironment extends Omit<SceneEnvironment, 'id'> {
  id: string;
  createdAt?: Date;
  updatedAt?: Date;
}

interface IArtStyle {
  styleId?: string; // 引用 Style 模型的 _id
  name: string;
  modifiers: string[];
}

interface IProjectSettings {
  artStyle: IArtStyle;
  narrationVoice: {
    voiceType: string;
    name: string;
    speed?: number;
    pitch?: number;
  };
  defaultMotionType: 'zoom_in' | 'zoom_out' | 'pan_left' | 'pan_right' | 'static';
}

interface IVideoTask {
  taskId: string;
  status: 'pending' | 'processing' | 'completed' | 'error';
  progress: number;
  step?: string;
  error?: string;
  videoUrl?: string;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * 项目输出配置
 * 注意：多章节项目中，每个章节生成独立的视频文件，不会合并所有章节为一个视频
 */
interface IProjectOutput {
  outputStrategy: OutputStrategy;  // 固定为 'per_chapter'
  finalVideoUrls?: string[];  // 多章节项目有多个视频 URL
  videoTask?: IVideoTask;
}

const VisualTraitsSchema = new Schema<IVisualTraits>(
  {
    appearance: { type: String, default: '' },
    ageApparent: { type: String, default: '' },
    distinctiveFeatures: { type: [String], default: [] },
    temperament: { type: String, default: '' },
  },
  { _id: false }
);

const CharacterReferenceImageSchema = new Schema<ICharacterReferenceImage>(
  {
    id: { type: String, required: true },
    source: { type: String, enum: ['generated', 'uploaded'], required: true },
    url: { type: String, required: true },
    isPrimary: { type: Boolean, default: false },
    description: String,
    seed: Number,
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const CharacterOutfitSchema = new Schema<ICharacterOutfit>(
  {
    name: { type: String, required: true },
    description: { type: String, required: true },
    referenceImage: String,
  },
  { _id: false }
);

const CharacterVisualSchema = new Schema<ICharacterVisual>(
  {
    basePrompt: { type: String, required: true },
    traits: { type: VisualTraitsSchema, default: {} },
    referenceImages: [CharacterReferenceImageSchema],
    outfits: [CharacterOutfitSchema],
  },
  { _id: false }
);

const VoiceConfigSchema = new Schema(
  {
    voiceType: { type: String, required: true },
    name: { type: String, required: true },
    speed: { type: Number, default: 1.0 },
    pitch: { type: Number, default: 0 },
  },
  { _id: false }
);

const CharacterMetadataSchema = new Schema<ICharacterMetadata>(
  {
    firstAppearance: { type: Number, default: 1 },
    appearanceCount: { type: Number, default: 1 },
    type: {
      type: String,
      enum: ['protagonist', 'major', 'minor', 'narrator'],
      default: 'minor',
    },
    notes: String,
  },
  { _id: false }
);

const CharacterProfileSchema = new Schema<ICharacterProfile>(
  {
    name: { type: String, required: true },
    visual: { type: CharacterVisualSchema, required: true },
    voice: { type: VoiceConfigSchema, required: true },
    metadata: { type: CharacterMetadataSchema, default: {} },
  },
  { _id: false }
);

const SceneEnvironmentSchema = new Schema<ISceneEnvironment>(
  {
    id: { type: String, required: true },
    name: { type: String, required: true },
    description: String,
    referenceImageUrl: { type: String, default: '' },
    referenceImageData: String,
    createdPrompt: String,
    isPrimary: { type: Boolean, default: false },
    // 系统自动生成的参考图字段
    generatedImageUrl: String,
    isSystemGenerated: { type: Boolean, default: false },
  },
  { _id: false }
);

const ArtStyleSchema = new Schema<IArtStyle>(
  {
    styleId: { type: String, default: 'manhwa-thick-painting' },  // 使用字符串 ID，默认韩漫厚涂风
    name: { type: String, default: '韩漫厚涂风' },
    modifiers: { type: [String], default: [] },
  },
  { _id: false }
);

const ProjectSettingsSchema = new Schema<IProjectSettings>(
  {
    artStyle: { type: ArtStyleSchema, default: { name: '日漫风格', modifiers: [] } },
    narrationVoice: {
      type: VoiceConfigSchema,
      default: { voiceType: 'BV001_streaming', name: '默认旁白' },
    },
    defaultMotionType: {
      type: String,
      enum: ['zoom_in', 'zoom_out', 'pan_left', 'pan_right', 'static'],
      default: 'static',
    },
  },
  { _id: false }
);

const VideoTaskSchema = new Schema<IVideoTask>(
  {
    taskId: { type: String, required: true },
    status: {
      type: String,
      enum: ['pending', 'processing', 'completed', 'error'],
      default: 'pending',
    },
    progress: { type: Number, default: 0 },
    step: String,
    error: String,
    videoUrl: String,
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const ProjectOutputSchema = new Schema<IProjectOutput>(
  {
    outputStrategy: {
      type: String,
      enum: ['per_chapter'],
      default: 'per_chapter',
    },
    finalVideoUrls: { type: [String], default: [] },
    videoTask: { type: VideoTaskSchema, default: null },
  },
  { _id: false }
);

export const ProjectSchema = new Schema<IProject>(
  {
    name: {
      type: String,
      required: [true, 'Project name is required'],
      trim: true,
      maxlength: [100, 'Project name cannot exceed 100 characters'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [500, 'Description cannot exceed 500 characters'],
    },
    status: {
      type: String,
      enum: ['draft', 'processing', 'completed', 'error'],
      default: 'draft',
    },
    chapters: [ChapterSchema],
    chapterOrder: { type: [String], default: [] },
    characterLibrary: [CharacterProfileSchema],
    sceneEnvironmentLibrary: [SceneEnvironmentSchema],
    settings: { type: ProjectSettingsSchema, default: {} },
    output: { type: ProjectOutputSchema, default: {} },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

ProjectSchema.index({ status: 1, createdAt: -1 });
ProjectSchema.index({ name: 'text', description: 'text' });

if (mongoose.models.Project) {
  delete mongoose.models.Project;
}
export const Project = mongoose.model<IProject>('Project', ProjectSchema);
