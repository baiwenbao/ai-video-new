import type { IProject } from '@/lib/db/models/Project';
import type { IScene } from '@/lib/db/models/Scene';

export function getFirstChapterScenes(project: IProject): IScene[] {
  return project.chapters[0]?.scenes || [];
}

export function getFirstChapterNovelContent(project: IProject): string {
  return project.chapters[0]?.novelContent || '';
}

export function setFirstChapterScenes(project: IProject, scenes: IScene[]): void {
  if (project.chapters[0]) {
    project.chapters[0].scenes = scenes;
  }
}

export function getFirstChapter(project: IProject): IProject['chapters'][0] | undefined {
  return project.chapters[0];
}

export function ensureChapter(project: IProject): void {
  if (project.chapters.length === 0) {
    project.chapters.push({
      id: `chapter_${Date.now()}`,
      order: 1,
      title: '第1章',
      novelContent: '',
      scenes: [],
      audio: {},
      assets: {},
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    project.chapterOrder = [project.chapters[0].id];
  }
}
