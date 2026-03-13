import { execFFmpeg } from '@/lib/utils/ffmpegExec';
import { validateFilePath } from '@/lib/utils/ffmpegExec';

const POSITION_MAP = {
  'top-left': '10:10',
  'top-right': 'W-w-10:10',
  'bottom-left': '10:H-h-10',
  'bottom-right': 'W-w-10:H-h-10',
  center: '(W-w)/2:(H-h)/2',
};

/**
 * 添加水印
 */
export async function addWatermark(
  inputPath: string,
  outputPath: string,
  watermarkPath: string,
  position: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' | 'center' = 'bottom-right',
  opacity: number = 0.5,
  timeout?: number
): Promise<void> {
  validateFilePath(inputPath);
  validateFilePath(outputPath);
  validateFilePath(watermarkPath);

  const overlayPosition = POSITION_MAP[position];

  await execFFmpeg([
    '-y',
    '-i', inputPath,
    '-i', watermarkPath,
    '-filter_complex',
    `[1:v]format=rgba,colorchannelmixer=aa=${opacity}[watermark];[0:v][watermark]overlay=${overlayPosition}`,
    '-c:a', 'copy',
    outputPath
  ], { timeout: timeout || 60000 });
}

/**
 * 添加字幕
 */
export async function addSubtitles(
  inputPath: string,
  outputPath: string,
  subtitlePath: string,
  style?: {
    font?: string;
    fontSize?: number;
    primaryColor?: string;
    position?: 'top' | 'bottom';
  },
  timeout?: number
): Promise<void> {
  validateFilePath(inputPath);
  validateFilePath(outputPath);
  validateFilePath(subtitlePath);

  const font = style?.font || 'Arial';
  const fontSize = style?.fontSize || 24;
  const primaryColor = style?.primaryColor || '&HFFFFFF';
  const marginV = 10;

  await execFFmpeg([
    '-y',
    '-i', inputPath,
    '-vf',
    `subtitles='${subtitlePath}':force_style='FontName=${font},FontSize=${fontSize},PrimaryColour=${primaryColor},MarginV=${marginV}'`,
    '-c:a', 'copy',
    outputPath
  ], { timeout: timeout || 60000 });
}

/**
 * 添加背景音乐
 */
export async function addBackgroundMusic(
  inputPath: string,
  outputPath: string,
  musicPath: string,
  volume: number = 0.3,
  timeout?: number
): Promise<void> {
  validateFilePath(inputPath);
  validateFilePath(outputPath);
  validateFilePath(musicPath);

  await execFFmpeg([
    '-y',
    '-i', inputPath,
    '-i', musicPath,
    '-filter_complex',
    `[0:a][1:a]amix=inputs=2:duration=first:weights=1 ${volume}[out]`,
    '-map', '0:v',
    '-map', '[out]',
    '-c:v', 'copy',
    '-c:a', 'aac',
    outputPath
  ], { timeout: timeout || 60000 });
}
