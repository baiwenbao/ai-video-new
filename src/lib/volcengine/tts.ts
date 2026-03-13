import axios from 'axios';
import type { ApiResponse } from './client';
import { saveAudio } from '@/lib/services/storage';
import { parseV3Response } from './v3-parser';

// V3 API 端点
const TTS_V3_BASE_URL = 'https://openspeech.bytedance.com/api/v3/tts/unidirectional';

// V3 配置
const TTS_APP_ID = process.env.VOLCENGINE_TTS_APP_ID;
const TTS_ACCESS_KEY = process.env.VOLCENGINE_TTS_ACCESS_KEY;
const TTS_RESOURCE_ID = process.env.VOLCENGINE_TTS_RESOURCE_ID || 'seed-tts-1.0';

// TTS 超时配置
const TTS_TIMEOUT_MS = 60000;

export interface TTSParams {
  text: string;
  voiceType: string;
  speed?: number;
  volume?: number;
  pitch?: number;
  projectId?: string;
  filename?: string;
  withTimestamp?: boolean;
}

export interface TTSResult {
  audioData: Buffer;
  duration: number;
  filePath?: string;
  url?: string;
  timestamps?: TimestampEntry[];
}

export interface TimestampEntry {
  text: string;
  start: number;
  end: number;
}

/**
 * 估算音频时长（基于数据量）
 */
export function estimateAudioDuration(dataLength: number): number {
  return Math.ceil(dataLength / 16000 * 1000);
}

/**
 * 生成请求 ID
 */
export function generateRequestId(): string {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * 单句语音合成 - V3 HTTP Chunked 接口
 * 
 * 火山引擎 TTS V3 API 文档：
 * https://www.volcengine.com/docs/6561/1598757
 * 
 * V3 vs V1 主要区别:
 * - 认证方式：X-Api-App-Id / X-Api-Access-Key / X-Api-Resource-Id
 * - 请求格式：user / req_params 结构
 * - 流式输出：HTTP Chunked 流式返回音频
 * - 时间戳：enable_subtitle (TTS 2.0) / enable_timestamp (TTS 1.0)
 */
export async function synthesizeSpeech(
  params: TTSParams
): Promise<ApiResponse<TTSResult>> {
  try {
    // 构建 V3 请求体
    const requestBody = {
      user: {
        uid: 'user_id',
      },
      req_params: {
        text: params.text,
        speaker: params.voiceType,
        audio_params: {
          format: 'mp3',
          sample_rate: 24000,
          speech_rate: params.speed ? Math.round((params.speed - 1) * 100) : 0,
          loudness_rate: params.volume ? Math.round((params.volume - 1) * 100) : 0,
          // TTS 1.0 使用 enable_timestamp，TTS 2.0 使用 enable_subtitle
          // 当前使用的 seed-tts-1.0 是 TTS 1.0 模型
          enable_timestamp: params.withTimestamp ?? false,
        },
      },
    };

    const response = await axios.post(
      TTS_V3_BASE_URL,
      requestBody,
      {
        headers: {
          'Content-Type': 'application/json',
          'X-Api-App-Id': TTS_APP_ID || '',
          'X-Api-Access-Key': TTS_ACCESS_KEY || '',
          'X-Api-Resource-Id': TTS_RESOURCE_ID,
          'X-Api-Request-Id': generateRequestId(),
        },
        timeout: TTS_TIMEOUT_MS,
        responseType: 'arraybuffer',
        // 允许接收 chunked 响应
        maxContentLength: Infinity,
        maxBodyLength: Infinity,
      }
    );

    // 检查响应状态
    if (response.status !== 200) {
      const errorText = Buffer.from(response.data as ArrayBuffer).toString('utf-8');
      try {
        const errorData = JSON.parse(errorText);
        return {
          success: false,
          error: `TTS API 错误：HTTP ${response.status}, code=${errorData.code}, message=${errorData.message || '未知错误'}`,
        };
      } catch {
        return {
          success: false,
          error: `TTS API 错误：HTTP ${response.status}, ${errorText}`,
        };
      }
    }

    // V3 API 返回的是连接的 JSON 对象
    const responseText = Buffer.from(response.data as ArrayBuffer).toString('utf-8');

    // 解析响应
    const audioChunks: Buffer[] = [];
    let timestamps: TimestampEntry[] | undefined;
    let totalDuration = 0;

    // v7.1.3: 使用公共 V3 解析器
    const parseResult = parseV3Response(responseText, { withTimestamp: params.withTimestamp });
    
    if (parseResult.error) {
      return {
        success: false,
        error: parseResult.error,
      };
    }

    audioChunks.push(...parseResult.audioChunks);
    totalDuration = parseResult.totalDuration;
    timestamps = parseResult.timestamps as TimestampEntry[] | undefined;

    // v7.1.1: 如果 API 未返回 usage.duration_ms，从 sentence 时间戳计算总时长
    if (totalDuration <= 0 && timestamps && timestamps.length > 0) {
      const lastTimestamp = timestamps[timestamps.length - 1];
      totalDuration = lastTimestamp.end;
      console.log('[synthesizeSpeech] 从 sentence 时间戳计算总时长:', totalDuration);
    }

    // 合并音频块
    const audioData = Buffer.concat(audioChunks);

    // v7.1.1: 禁止估算时长，必须从 TTS 服务获取实际时长
    if (totalDuration <= 0) {
      console.error('[synthesizeSpeech] TTS API 未返回 duration_ms 或 sentence 时间戳');
      return {
        success: false,
        error: 'TTS API 未返回时长信息，请检查 API 响应（enable_timestamp 是否启用）',
      };
    }
    const duration = totalDuration;

    // 保存音频文件
    if (params.projectId && params.filename) {
      const saveResult = await saveAudio(
        params.projectId,
        params.filename,
        audioData
      );

      if (saveResult.success && saveResult.path) {
        return {
          success: true,
          data: {
            audioData,
            duration,
            filePath: saveResult.path,
            url: saveResult.url,
            timestamps,
          },
        };
      }
    }

    // 不保存文件，只返回数据
    return {
      success: true,
      data: {
        audioData,
        duration,
        timestamps,
      },
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : '语音合成失败',
    };
  }
}
