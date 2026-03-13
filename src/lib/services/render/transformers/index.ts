import { execFFmpeg } from '@/lib/utils/ffmpegExec';
import { validateFilePath } from '@/lib/utils/ffmpegExec';

/**
 * 调整视频参数（分辨率、帧率、码率）
 */
export async function adjustVideo(
  inputPath: string,
  outputPath: string,
  config: {
    width?: number;
    height?: number;
    fps?: number;
    bitrate?: string;
  },
  timeout?: number
): Promise<void> {
  validateFilePath(inputPath);
  validateFilePath(outputPath);

  const filters: string[] = [];

  if (config.width || config.height) {
    filters.push(`scale=${config.width || -1}:${config.height || -1}`);
  }

  if (config.fps) {
    filters.push(`fps=${config.fps}`);
  }

  const args: string[] = ['-y', '-i', inputPath];

  if (filters.length > 0) {
    args.push('-vf', filters.join(','));
  }

  if (config.bitrate) {
    args.push('-b:v', config.bitrate);
  }

  args.push('-c:v', 'libx264', '-c:a', 'copy', outputPath);

  await execFFmpeg(args, { timeout: timeout || 60000 });
}

/**
 * 视频转码
 */
export async function transcodeVideo(
  inputPath: string,
  outputPath: string,
  config: {
    format?: 'mp4' | 'webm' | 'mov';
    videoCodec?: string;
    audioCodec?: string;
    videoBitrate?: string;
    audioBitrate?: string;
  },
  timeout?: number
): Promise<void> {
  validateFilePath(inputPath);
  validateFilePath(outputPath);

  const args: string[] = ['-y', '-i', inputPath];

  if (config.videoCodec) {
    args.push('-c:v', config.videoCodec);
  }

  if (config.audioCodec) {
    args.push('-c:a', config.audioCodec);
  }

  if (config.videoBitrate) {
    args.push('-b:v', config.videoBitrate);
  }

  if (config.audioBitrate) {
    args.push('-b:a', config.audioBitrate);
  }

  args.push(outputPath);

  await execFFmpeg(args, { timeout: timeout || 120000 });
}
