import { writeFile } from 'fs/promises';
import path from 'path';
import { execFFmpeg } from '@/lib/utils/ffmpegExec';
import { validateFilePath } from '@/lib/utils/ffmpegExec';
import { ensureDir } from '../storage';

/**
 * 场景拼接 - 将多个场景视频连接起来
 */
export async function concatScenes(
  scenePaths: string[],
  outputPath: string,
  transition?: 'none' | 'fade' | 'crossfade',
  timeout?: number
): Promise<void> {
  if (scenePaths.length === 0) {
    throw new Error('No scenes to concat');
  }

  scenePaths.forEach(validateFilePath);
  validateFilePath(outputPath);

  if (scenePaths.length === 1) {
    await execFFmpeg(['-y', '-i', scenePaths[0], '-c', 'copy', outputPath], { timeout: timeout || 60000 });
    return;
  }

  const listContent = scenePaths.map((p) => `file '${path.resolve(p)}'`).join('\n');
  const listPath = path.join(path.dirname(outputPath), 'concat_list.txt');

  await ensureDir(path.dirname(outputPath));
  await writeFile(listPath, listContent);

  const fadeDuration = 0.5;

  if (transition === 'fade' || transition === 'crossfade') {
    await execFFmpeg([
      '-y',
      '-f', 'concat',
      '-safe', '0',
      '-i', listPath,
      '-vf', `fade=t=out:st=${scenePaths.length - 1}:d=${fadeDuration}`,
      '-c:v', 'libx264',
      '-c:a', 'aac',
      '-b:a', '192k',
      outputPath
    ], { timeout: timeout || 120000 });
  } else {
    // 使用 concat demuxer 拼接，视频 copy，音频重新编码
    // 音频时长由 composeScene 中的 apad 精确控制
    await execFFmpeg([
      '-y',
      '-f', 'concat',
      '-safe', '0',
      '-i', listPath,
      '-c:v', 'copy',
      '-c:a', 'aac',
      '-b:a', '192k',
      outputPath
    ], { timeout: timeout || 60000 });
  }
}
