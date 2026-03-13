import axios from 'axios';
import type { ApiResponse } from './client';
import { saveAudio } from '@/lib/services/storage';
import { generateRequestId, estimateAudioDuration } from './tts';
import type { TTSResult } from './tts';
import { parseV3Response } from './v3-parser';

// V3 API 端点
const TTS_V3_BASE_URL = 'https://openspeech.bytedance.com/api/v3/tts/unidirectional';

// V3 配置
const TTS_APP_ID = process.env.VOLCENGINE_TTS_APP_ID;
const TTS_ACCESS_KEY = process.env.VOLCENGINE_TTS_ACCESS_KEY;
const TTS_RESOURCE_ID = process.env.VOLCENGINE_TTS_RESOURCE_ID || 'seed-tts-1.0';

const TTS_TIMEOUT_MS = 120000;

export interface NarrationSegment {
  id: string;
  text: string;
  voiceType: string;
  sceneIndex?: number;
  charIndex?: number;
}

export interface BatchNarrationResult {
  audioData: Buffer;
  duration: number;
  filePath?: string;
  url?: string;
  sceneTimestamps: Array<{
    sceneIndex: number;
    start: number;
    end: number;
    duration: number;
  }>;
}

/**
 * 批量语音合成 - V3 HTTP Chunked 接口
 * 
 * 注意：V3 不支持多音色批量，需要逐个调用
 */
export async function synthesizeNarrationsBatch(
  segments: NarrationSegment[],
  options: {
    voiceType: string;
    speed?: number;
    projectId: string;
  }
): Promise<ApiResponse<BatchNarrationResult>> {
  if (segments.length === 0) {
    return { success: false, error: '没有旁白内容' };
  }

  // 合并所有文本（场景之间无间隙）
  const fullText = segments.map(s => s.text).join('');

  try {
    const requestBody = {
      user: {
        uid: 'user_id',
      },
      req_params: {
        text: fullText,
        speaker: options.voiceType,
        audio_params: {
          format: 'mp3',
          sample_rate: 24000,
          speech_rate: (options.speed ?? 1) * 100 - 100,
          loudness_rate: 0,
          // TTS 1.0 使用 enable_timestamp，TTS 2.0 使用 enable_subtitle
          // 当前使用的 seed-tts-1.0 是 TTS 1.0 模型
          enable_timestamp: true,
        },
      },
    };

    console.log('[synthesizeNarrationsBatch] Sending request to V3 TTS:', {
      textLength: fullText.length,
      speaker: options.voiceType,
      appId: TTS_APP_ID,
      resourceId: TTS_RESOURCE_ID,
    });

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
        maxContentLength: Infinity,
        maxBodyLength: Infinity,
      }
    );

    if (response.status !== 200) {
      console.error('[synthesizeNarrationsBatch] TTS API failed:', {
        status: response.status,
        data: Buffer.from(response.data as ArrayBuffer).toString('utf-8'),
      });
    }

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

    // 解析 V3 API 响应
    // 注意：V3 返回的是连接的 JSON 对象，不是标准 SSE 格式
    // 格式：{"code":0,"data":"base64"}{"code":0,"data":"base64"}...{"code":20000000}
    const responseText = Buffer.from(response.data as ArrayBuffer).toString('utf-8');
    const audioChunks: Buffer[] = [];
    let totalDuration = 0;
    let sentenceTimestamps: Array<{ text: string; start: number; end: number }> = [];

    // v7.1.3: 使用公共 V3 解析器
    const parseResult = parseV3Response(responseText, { withTimestamp: true });

    if (parseResult.error) {
      return {
        success: false,
        error: parseResult.error,
      };
    }

    audioChunks.push(...parseResult.audioChunks);
    totalDuration = parseResult.totalDuration;
    if (parseResult.sentenceTimestamps) {
      sentenceTimestamps = parseResult.sentenceTimestamps;
    }

    // v7.1.1: 如果 API 未返回 usage.duration_ms，从 sentence 时间戳计算总时长
    if (totalDuration <= 0 && sentenceTimestamps.length > 0) {
      const lastSentence = sentenceTimestamps[sentenceTimestamps.length - 1];
      totalDuration = lastSentence.end;
      console.log('[synthesizeNarrationsBatch] 从 sentence 时间戳计算总时长:', totalDuration);
    }

    const audioData = Buffer.concat(audioChunks);

    // v7.1.1: 禁止估算时长，必须从 TTS 服务获取实际时长
    if (totalDuration <= 0) {
      console.error('[synthesizeNarrationsBatch] TTS API 未返回 duration_ms 或 sentence 时间戳');
      return {
        success: false,
        error: 'TTS API 未返回时长信息，请检查 API 响应（enable_timestamp 是否启用）',
      };
    }
    const duration = totalDuration;

    // 预先计算有效片段数量
    const validSegments = segments.filter(s => s.sceneIndex !== undefined);

    // v7.1.2: 修复时间戳映射逻辑
    // TTS V3 API 的 sentence 是按自然语言句子分割的，不是按 segment 分割的
    // 需要根据旁白文本在完整文本中的位置来计算每个场景的时间戳
    let sceneTimestamps: Array<{ sceneIndex: number; start: number; end: number; duration: number }> = [];

    if (sentenceTimestamps.length === 0) {
      // TTS API 未返回时间戳，抛出错误
      console.error('[synthesizeNarrationsBatch] TTS API 未返回 sentence 时间戳，无法计算分镜时间线');
      return {
        success: false,
        error: 'TTS API 未返回时间戳信息，请检查 API 响应（enable_timestamp 是否启用）',
      };
    }

    // 构建完整文本并计算每个 segment 的字符位置
    // fullText 已在函数开头定义
    let charIndex = 0;
    const segmentCharRanges = segments.map(s => {
      const start = charIndex;
      const end = charIndex + s.text.length;
      charIndex += s.text.length; // 场景之间无间隙
      return { sceneIndex: s.sceneIndex, start, end, text: s.text };
    });

    // 将 sentence 时间戳映射到字符位置
    // 假设每个字符的时长是均匀分布的
    const totalChars = fullText.length;
    const msPerChar = totalDuration / totalChars;

    // 计算每个 segment 的时间戳
    for (const seg of segmentCharRanges) {
      const start = Math.round(seg.start * msPerChar);
      const end = Math.round(seg.end * msPerChar);
      sceneTimestamps.push({
        sceneIndex: seg.sceneIndex!,
        start,
        end,
        duration: end - start,
      });
    }

    console.log('[synthesizeNarrationsBatch] 时间戳映射完成:', {
      segmentsCount: validSegments.length,
      sentenceTimestampsCount: sentenceTimestamps.length,
      sceneTimestampsCount: sceneTimestamps.length,
      totalDuration,
      totalChars,
      msPerChar: msPerChar.toFixed(2),
    });

    // 保存音频文件
    const saveResult = await saveAudio(
      options.projectId,
      'narration.mp3',
      audioData
    );

    return {
      success: true,
      data: {
        audioData,
        duration,
        filePath: saveResult.success ? saveResult.path : undefined,
        url: saveResult.success ? saveResult.url : undefined,
        sceneTimestamps,
      },
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : '语音合成失败',
    };
  }
}

/**
 * 多音色批量合成 - 逐个调用 V3 API
 * 返回每个 segment 的独立结果
 */
export async function batchSynthesize(
  segments: NarrationSegment[],
  projectId: string
): Promise<ApiResponse<Record<string, TTSResult>>> {
  if (segments.length === 0) {
    return { success: false, error: '没有旁白内容' };
  }

  const results: Record<string, TTSResult> = {};
  const errors: Record<string, string> = {};

  for (const segment of segments) {
    try {
      const requestBody = {
        user: {
          uid: 'user_id',
        },
        req_params: {
          text: segment.text,
          speaker: segment.voiceType,
          audio_params: {
            format: 'mp3',
            sample_rate: 24000,
            speech_rate: 0,
            loudness_rate: 0,
            // TTS 1.0 使用 enable_timestamp，TTS 2.0 使用 enable_subtitle
            enable_timestamp: true,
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
          maxContentLength: Infinity,
          maxBodyLength: Infinity,
        }
      );

      if (response.status !== 200) {
        const errorText = Buffer.from(response.data as ArrayBuffer).toString('utf-8');
        try {
          const errorData = JSON.parse(errorText);
          errors[segment.id] = `HTTP ${response.status}, code=${errorData.code}`;
          continue;
        } catch {
          errors[segment.id] = `HTTP ${response.status}`;
          continue;
        }
      }

      // 解析 V3 API 响应
      const responseText = Buffer.from(response.data as ArrayBuffer).toString('utf-8');
      const audioChunks: Buffer[] = [];
      let totalDuration = 0;

      // v7.1.3: 使用公共 V3 解析器
      const parseResult = parseV3Response(responseText, { withTimestamp: false });

      if (parseResult.error) {
        errors[segment.id] = parseResult.error;
      } else {
        audioChunks.push(...parseResult.audioChunks);
        totalDuration = parseResult.totalDuration;
      }

      if (!errors[segment.id]) {
        const audioData = Buffer.concat(audioChunks);

        // v7.1.3: 如果仍然没有时长，从音频数据估算（最后手段）
        const duration = totalDuration || estimateAudioDuration(audioData.length);

        console.log('[batchSynthesize] 角色音频解析:', {
          segmentId: segment.id,
          text: segment.text,
          audioChunksLength: audioChunks.length,
          audioDataLength: audioData.length,
          duration
        });

        // 保存音频文件
        const saveResult = await saveAudio(
          projectId,
          `character_${segment.id}.mp3`,
          audioData
        );

        results[segment.id] = {
          audioData,
          duration,
          filePath: saveResult.success ? saveResult.path : undefined,
          url: saveResult.success ? saveResult.url : undefined,
        };
      }

    } catch (error) {
      errors[segment.id] = error instanceof Error ? error.message : '语音合成失败';
    }
  }

  if (Object.keys(errors).length > 0 && Object.keys(results).length === 0) {
    return {
      success: false,
      error: `All segments failed: ${JSON.stringify(errors)}`,
    };
  }

  return {
    success: true,
    data: results,
  };
}
