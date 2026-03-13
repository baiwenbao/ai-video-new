import { Chapter } from './chapter';
import { CharacterProfile, ArtStyle, VoiceConfig } from './character';
import type { MotionType } from './scene';
import type { SceneEnvironment } from './sceneEnvironment';

export type ProjectStatus = 'draft' | 'processing' | 'completed' | 'error';
export type OutputStrategy = 'per_chapter';  // 每章独立视频，不合并

export interface Project {
  id: string;
  name: string;
  description?: string;
  status: ProjectStatus;
  chapters: Chapter[];
  chapterOrder: string[];
  characterLibrary: CharacterProfile[];
  sceneEnvironmentLibrary: SceneEnvironment[];
  settings: ProjectSettings;
  output: ProjectOutput;
  createdAt: Date;
  updatedAt: Date;
}

export interface ProjectSettings {
  artStyle: ArtStyle;
  narrationVoice: VoiceConfig;
  defaultMotionType: MotionType;
}

/**
 * 项目输出配置
 * 注意：多章节项目中，每个章节生成独立的视频文件，不会合并所有章节为一个视频
 */
export interface ProjectOutput {
  outputStrategy: OutputStrategy;  // 固定为 'per_chapter'
  finalVideoUrls?: string[];  // 多章节项目有多个视频 URL
}

export interface ChapterTransition {
  type: 'fade' | 'dissolve' | 'cut';
  duration: number;
}

export interface ProjectCreateInput {
  name: string;
  description?: string;
  chapters?: {
    title?: string;
    content: string;
    order?: number;
  }[];
}

export interface ProjectCreateResult {
  id: string;
  name: string;
  status: ProjectStatus;
  chapterCount: number;
}

export interface ProjectUpdateInput {
  name?: string;
  description?: string;
  status?: ProjectStatus;
  settings?: Partial<ProjectSettings>;
  output?: Partial<ProjectOutput>;
}

export interface ProjectListItem {
  id: string;
  name: string;
  description?: string;
  status: ProjectStatus;
  chapterCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface ProjectDetail extends Project {
  totalDuration?: number;
}
