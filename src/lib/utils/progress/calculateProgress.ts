import type { IChapter } from '@/lib/db/models/Chapter';
import type { IScene } from '@/lib/db/models/Scene';

/**
 * Calculate processing progress for a chapter.
 *
 * @param chapter - The chapter to calculate progress for
 * @returns Progress value (0-100)
 */
export function calculateProgress(chapter: IChapter): number {
  if (!chapter.scenes || chapter.scenes.length === 0) {
    return 0;
  }

  const totalScenes = chapter.scenes.length;
  const processedScenes = chapter.scenes.filter(
    (scene: IScene) => scene.assets?.videoUrl || scene.assets?.videoPath
  ).length;

  return Math.round((processedScenes / totalScenes) * 100);
}
