import { execFFprobe, validateFilePath } from './ffmpegExec';

export async function getAudioDuration(filePath: string): Promise<number> {
  validateFilePath(filePath);
  try {
    const result = await execFFprobe([
      '-v', 'error',
      '-show_entries', 'format=duration',
      '-of', 'default=noprint_wrappers=1:nokey=1',
      filePath
    ]);
    const durationSeconds = parseFloat(result.stdout.trim());
    return Math.round(durationSeconds * 1000);
  } catch (error) {
    console.error('Failed to get audio duration:', error);
    throw new Error(`Failed to get audio duration for ${filePath}`);
  }
}

export async function getVideoDuration(filePath: string): Promise<number> {
  validateFilePath(filePath);
  try {
    const result = await execFFprobe([
      '-v', 'error',
      '-show_entries', 'format=duration',
      '-of', 'default=noprint_wrappers=1:nokey=1',
      filePath
    ]);
    const durationSeconds = parseFloat(result.stdout.trim());
    return Math.round(durationSeconds * 1000);
  } catch (error) {
    console.error('Failed to get video duration:', error);
    throw new Error(`Failed to get video duration for ${filePath}`);
  }
}

export async function getMediaInfo(filePath: string): Promise<{
  duration: number;
  width?: number;
  height?: number;
  format?: string;
}> {
  validateFilePath(filePath);
  try {
    const result = await execFFprobe([
      '-v', 'error',
      '-show_entries', 'format=duration:stream=width,height:format=format_name',
      '-of', 'json',
      filePath
    ]);
    
    const data = JSON.parse(result.stdout);
    const format = data.format || {};
    const stream = data.streams?.[0] || {};
    
    return {
      duration: Math.round(parseFloat(format.duration || '0') * 1000),
      width: stream.width || undefined,
      height: stream.height || undefined,
      format: format.format_name || undefined,
    };
  } catch (error) {
    console.error('Failed to get media info:', error);
    throw new Error(`Failed to get media info for ${filePath}`);
  }
}
