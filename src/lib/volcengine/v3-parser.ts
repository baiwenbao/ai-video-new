/**
 * 火山引擎 TTS V3 API 响应解析器
 * 
 * API 返回格式：{"code":0,"data":"base64"}{"code":0,"data":"base64"}...{"code":20000000}
 * 使用括号深度匹配解析连接的 JSON 对象
 */

export interface V3ParseOptions {
  withTimestamp?: boolean;
}

export interface V3ParseResult {
  audioChunks: Buffer[];
  totalDuration: number;
  timestamps?: Array<{ text: string; start: number; end: number }>;
  sentenceTimestamps?: Array<{ text: string; start: number; end: number }>;
  error?: string;
}

/**
 * 解析 V3 API 响应
 * @param responseText API 响应文本
 * @param options 解析选项
 * @returns 解析结果
 */
export function parseV3Response(
  responseText: string,
  options?: V3ParseOptions
): V3ParseResult {
  const audioChunks: Buffer[] = [];
  let totalDuration = 0;
  const timestamps: Array<{ text: string; start: number; end: number }> = [];
  const sentenceTimestamps: Array<{ text: string; start: number; end: number }> = [];

  // 使用括号深度匹配解析 JSON 对象
  const jsonObjects: string[] = [];
  let depth = 0;
  let start = -1;

  for (let i = 0; i < responseText.length; i++) {
    if (responseText[i] === '{') {
      if (depth === 0) start = i;
      depth++;
    } else if (responseText[i] === '}') {
      depth--;
      if (depth === 0 && start >= 0) {
        jsonObjects.push(responseText.substring(start, i + 1));
        start = -1;
      }
    }
  }

  for (let i = 0; i < jsonObjects.length; i++) {
    const jsonStr = jsonObjects[i];
    if (!jsonStr.trim()) continue;

    try {
      const data = JSON.parse(jsonStr);

      // 检查错误码
      if (data.code && data.code !== 0 && data.code !== 20000000) {
        return {
          audioChunks: [],
          totalDuration: 0,
          error: `TTS API 错误：code=${data.code}, message=${data.message || '未知错误'}`,
        };
      }

      // 收集音频数据
      if (data.data && typeof data.data === 'string') {
        const audioChunk = Buffer.from(data.data, 'base64');
        audioChunks.push(audioChunk);
      }

      // 解析时间戳（sentence 级别）
      if (options?.withTimestamp && data.sentence && data.sentence.words && data.sentence.words.length > 0) {
        const timestamp = {
          text: data.sentence.text || '',
          start: Math.round(data.sentence.words[0].startTime * 1000),
          end: Math.round(data.sentence.words[data.sentence.words.length - 1].endTime * 1000),
        };
        timestamps.push(timestamp);
        sentenceTimestamps.push(timestamp);
      }

      // 获取时长
      if (data.usage?.duration_ms) {
        totalDuration = data.usage.duration_ms;
      } else if (data.sentence?.words?.length > 0) {
        // 从 sentence.words 计算时长
        const lastWord = data.sentence.words[data.sentence.words.length - 1];
        totalDuration = Math.round(lastWord.endTime * 1000);
      }

    } catch (e) {
      console.warn('解析 TTS 响应失败:', {
        error: (e as Error).message,
        jsonStr: jsonStr.substring(0, 200),
        index: i,
      });
    }
  }

  return {
    audioChunks,
    totalDuration,
    timestamps: options?.withTimestamp ? timestamps : undefined,
    sentenceTimestamps: options?.withTimestamp ? sentenceTimestamps : undefined,
  };
}
