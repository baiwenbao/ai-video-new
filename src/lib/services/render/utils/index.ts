import { execFFprobe, execFFmpeg } from '@/lib/utils/ffmpegExec';
import { validateFilePath } from '@/lib/utils/ffmpegExec';
import type { VideoInfo } from '../types';

interface FFProbeStream {
  codec_type: string;
  codec_name?: string;
  width?: number;
  height?: number;
  r_frame_rate?: string;
}

interface FFProbeFormat {
  duration?: string;
  bit_rate?: string;
}

function parseFrameRate(r_frame_rate: string): number {
  if (!r_frame_rate) return 30;
  const parts = r_frame_rate.split('/');
  if (parts.length === 2) {
    const num = parseInt(parts[0], 10);
    const den = parseInt(parts[1], 10) || 1;
    return num / den;
  }
  return parseFloat(r_frame_rate) || 30;
}

/**
 * 获取视频信息
 */
export async function getVideoInfo(videoPath: string): Promise<VideoInfo> {
  validateFilePath(videoPath);

  const result = await execFFprobe([
    '-v', 'quiet',
    '-print_format', 'json',
    '-show_format',
    '-show_streams',
    videoPath
  ]);

  const data = JSON.parse(result.stdout) as { streams?: FFProbeStream[]; format?: FFProbeFormat };
  const videoStream = data.streams?.find((s) => s.codec_type === 'video');
  const format = data.format;

  return {
    duration: parseFloat(format?.duration || '0'),
    width: videoStream?.width || 0,
    height: videoStream?.height || 0,
    fps: parseFrameRate(videoStream?.r_frame_rate || '30'),
    codec: videoStream?.codec_name || 'unknown',
    bitrate: parseInt(format?.bit_rate || '0', 10),
  };
}

/**
 * 从视频中提取音频
 */
export async function extractAudio(
  videoPath: string,
  outputPath: string,
  timeout?: number
): Promise<void> {
  validateFilePath(videoPath);
  validateFilePath(outputPath);

  await execFFmpeg([
    '-y',
    '-i', videoPath,
    '-vn',
    '-c:a', 'copy',
    outputPath
  ], { timeout: timeout || 60000 });
}

/**
 * 生成视频缩略图
 */
export async function generateThumbnail(
  videoPath: string,
  outputPath: string,
  timestamp: number = 0,
  timeout?: number
): Promise<void> {
  validateFilePath(videoPath);
  validateFilePath(outputPath);

  await execFFmpeg([
    '-y',
    '-i', videoPath,
    '-ss', String(timestamp),
    '-vframes', '1',
    '-q:v', '2',
    outputPath
  ], { timeout: timeout || 30000 });
}
