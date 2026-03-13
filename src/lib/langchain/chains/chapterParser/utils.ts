/**
 * 工具函数和配置
 */

// ==================== 质量等级配置 ====================

/**
 * 质量等级
 * - S 级：精品漫剧（单镜头≤5 秒，25 个镜头+/分钟）
 * - A 级：优质漫剧（单镜头≤6 秒，18-20 个镜头/分钟）
 * - B 级：合格漫剧（单镜头≤8 秒，12 个镜头+/分钟）
 */
export type QualityLevel = 'S' | 'A' | 'B';

export const QUALITY_CONFIG = {
  S: {
    name: 'S 级精品',
    minCharsPerScene: 12, // 单分镜旁白最小字数
    maxCharsPerScene: 15, // 单分镜旁白字数上限
    targetShotCountPerMin: 25, // 每分钟目标镜头数
    shotDuration: '3-5 秒', // 单镜头时长范围
    sceneTypeLimits: {
      dialogue: 15, // 对话场景字数上限
      action: 10, // 动作场景字数上限
      emotion: 15, // 情绪场景字数上限
      transition: 10, // 转场场景字数上限
    },
  },
  A: {
    name: 'A 级优质',
    minCharsPerScene: 15,
    maxCharsPerScene: 20,
    targetShotCountPerMin: 18,
    shotDuration: '4-6 秒',
    sceneTypeLimits: {
      dialogue: 20,
      action: 12,
      emotion: 20,
      transition: 15,
    },
  },
  B: {
    name: 'B 级合格',
    minCharsPerScene: 18,
    maxCharsPerScene: 25,
    targetShotCountPerMin: 12,
    shotDuration: '5-8 秒',
    sceneTypeLimits: {
      dialogue: 25,
      action: 15,
      emotion: 25,
      transition: 20,
    },
  },
} as const;

// ==================== 工具函数 ====================

/**
 * 估算语音时长（基于语速系数法）
 * 注意：此函数仅用于 LLM 预估时长参考，实际时长以 TTS 输出为准
 *
 * 语速基准：
 * - 基准语速：200ms/字（5 字/秒）
 * - 旁白默认倍率：1.3x → 约 154ms/字（6.5 字/秒）
 * - 对话默认倍率：0.6x → 约 333ms/字（3 字/秒）
 */
export function estimateDuration(
  text: string,
  emotion: string,
  speechType: 'narration' | 'dialogue' = 'narration'
): number {
  // 基准语速：200ms/字（5 字/秒）
  const BASE_MS_PER_CHAR = 200;

  // 旁白 vs 对话 速率倍率
  // 旁白：1.3x 倍速 → 更快（200ms ÷ 1.3 ≈ 154ms/字）
  // 对话：0.6x 倍速 → 更慢（200ms ÷ 0.6 ≈ 333ms/字，含自然停顿）
  const speedRate = speechType === 'dialogue' ? 0.6 : 1.3;

  // 情绪调整系数
  const emotionModifiers: Record<string, number> = {
    tension: 1.1,    // 紧张则语速稍快
    calm: 0.85,      // 平静则语速慢
    anger: 1.05,     // 愤怒语速稍快
    sadness: 0.75,   // 悲伤语速最慢
    excitement: 1.15,// 兴奋语速快
    fear: 1.05,      // 恐惧语速稍快
    neutral: 1.0,    // 中性语速
  };

  const emotionModifier = emotionModifiers[emotion.toLowerCase()] || 1.0;

  // 有效速率 = 基础速率 × 情绪系数
  const effectiveSpeedRate = speedRate * emotionModifier;

  // 每字时长 = 基准 200ms ÷ 有效速率
  // 速率越快，每字耗时越短
  const msPerChar = BASE_MS_PER_CHAR / effectiveSpeedRate;

  // 时长 = 字数 × 每字时长（无缓冲）
  return Math.ceil(text.length * msPerChar);
}

// ==================== LLM 包装与自校验重试机制 ====================

import type { ZodSchema, ZodError } from 'zod';
import axios from 'axios';

/**
 * 从嵌套对象中获取值
 */
function getNestedValue(obj: any, path: string[]): any {
  let current = obj;
  for (const key of path) {
    if (current === null || current === undefined) {
      return undefined;
    }
    current = current[key];
  }
  return current;
}

/**
 * 将提取出来的 JSON 字符串化并交由 Zod 解析，如果失败抛出具体错误供下一轮 LLM 修正使用。
 * 内含轻量级值映射清洗：自动修正 LLM 常见的枚举值变体（如 "narration" → "monologue"）
 */
function attemptParseJson<T>(content: string, schema: ZodSchema<T>, logFile: string): T {
  const fs = require('fs');
  const jsonMatch = content.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    throw new Error(`无法从 LLM 结果中提取有效的 JSON 数据，当前结果的前 200 字符: ${content.substring(0, 200)}`);
  }

  // 轻量级值映射：将 LLM 常见的无效枚举值转换为合法值
  let normalizedJson = jsonMatch[0];

  // sceneType 规范化
  normalizedJson = normalizedJson
    .replace(/"sceneType":\s*"narration"/g, '"sceneType": "monologue"')
    .replace(/"sceneType":\s*"旁白"/g, '"sceneType": "monologue"')
    .replace(/"sceneType":\s*"对白"/g, '"sceneType": "dialogue"')
    .replace(/"sceneType":\s*"emotion"/g, '"sceneType": "monologue"')
    .replace(/"sceneType":\s*"情绪"/g, '"sceneType": "monologue"')
    .replace(/"sceneType":\s*"environment"/g, '"sceneType": "action"')
    .replace(/"sceneType":\s*"环境"/g, '"sceneType": "action"');

  // shotType 处理中文幻觉
  normalizedJson = normalizedJson
    .replace(/"shotType":\s*"极特写"/g, '"shotType": "extreme_closeup"')
    .replace(/"shotType":\s*"近景"/g, '"shotType": "closeup"')
    .replace(/"shotType":\s*"中近景"/g, '"shotType": "medium_closeup"')
    .replace(/"shotType":\s*"中景"/g, '"shotType": "medium"')
    .replace(/"shotType":\s*"中全景"/g, '"shotType": "medium_full"')
    .replace(/"shotType":\s*"全景"/g, '"shotType": "full"')
    .replace(/"shotType":\s*"远景"/g, '"shotType": "long"');

  // role 字段处理中文/变体幻觉
  normalizedJson = normalizedJson
    .replace(/"role":\s*"main"/g, '"role": "protagonist"')
    .replace(/"role":\s*"主角"/g, '"role": "protagonist"')
    .replace(/"role":\s*"次要"/g, '"role": "supporting"')
    .replace(/"role":\s*"配角"/g, '"role": "supporting"')
    .replace(/"role":\s*"小角色"/g, '"role": "minor"')
    .replace(/"role":\s*"群众"/g, '"role": "minor"')
    .replace(/"role":\s*"反派"/g, '"role": "antagonist"');

  // motion 字段规范化（支持中文和英文变体）
  // 核心 6 种：static, slow_pan, push_in, pull_out, dynamic, shake
  normalizedJson = normalizedJson
    .replace(/"motion":\s*"静止"/g, '"motion": "static"')
    .replace(/"motion":\s*"推进"/g, '"motion": "push_in"')
    .replace(/"motion":\s*"拉远"/g, '"motion": "pull_out"')
    .replace(/"motion":\s*"震动"/g, '"motion": "shake"')
    .replace(/"motion":\s*"动态"/g, '"motion": "dynamic"')
    .replace(/"motion":\s*"slow[_\s]?pan"/gi, '"motion": "slow_pan"')
    .replace(/"motion":\s*"pan[_\s]?left"/gi, '"motion": "slow_pan"')
    .replace(/"motion":\s*"pan[_\s]?right"/gi, '"motion": "slow_pan"')
    .replace(/"motion":\s*"tilt[_\s]?up"/gi, '"motion": "dynamic"')
    .replace(/"motion":\s*"tilt[_\s]?down"/gi, '"motion": "dynamic"')
    .replace(/"motion":\s*"zoom[_\s]?in"/gi, '"motion": "push_in"')
    .replace(/"motion":\s*"zoom[_\s]?out"/gi, '"motion": "pull_out"')
    .replace(/"motion":\s*"dolly[_\s]?in"/gi, '"motion": "push_in"')
    .replace(/"motion":\s*"dolly[_\s]?out"/gi, '"motion": "pull_out"');

  // pov 字段规范化（支持多种变体）
  normalizedJson = normalizedJson
    .replace(/"pov":\s*"第一人称"/g, '"pov": "first_person"')
    .replace(/"pov":\s*"第三人称"/g, '"pov": "third_person"')
    .replace(/"pov":\s*"上帝视角"/g, '"pov": "god_eye"')
    .replace(/"pov":\s*"过肩"/g, '"pov": "over_shoulder"')
    .replace(/"pov":\s*"god['\"]s eye view"/gi, '"pov": "god_eye"')
    .replace(/"pov":\s*"god['\"]s eye"/gi, '"pov": "god_eye"')
    .replace(/"pov":\s*"God['\"]s Eye View"/g, '"pov": "god_eye"')
    .replace(/"pov":\s*"God['\"]s Eye"/g, '"pov": "god_eye"')
    .replace(/"pov":\s*"third person"/gi, '"pov": "third_person"')
    .replace(/"pov":\s*"first person"/gi, '"pov": "first_person"')
    .replace(/"pov":\s*"over shoulder"/gi, '"pov": "over_shoulder"')
    .replace(/"pov":\s*"Over-the-shoulder"/g, '"pov": "over_shoulder"')
    .replace(/"pov":\s*"Over the shoulder"/g, '"pov": "over_shoulder"')
    // 处理带空格变体
    .replace(/"pov":\s*"first\s*person"/gi, '"pov": "first_person"')
    .replace(/"pov":\s*"third\s*person"/gi, '"pov": "third_person"')
    .replace(/"pov":\s*"god\s*eye"/gi, '"pov": "god_eye"')
    .replace(/"pov":\s*"over\s*shoulder"/gi, '"pov": "over_shoulder"')
    // 处理 POV 前缀格式
    .replace(/"pov":\s*"POV:\s*first\s*person"/gi, '"pov": "first_person"')
    .replace(/"pov":\s*"POV:\s*third\s*person"/gi, '"pov": "third_person"')
    .replace(/"pov":\s*"POV:\s*/gi, '"pov": "')
    .replace(/"pov":\s*"视角：\s*/gi, '"pov": "')
    // 处理默认值
    .replace(/"pov":\s*" POV"/gi, '"pov": "third_person"')
    .replace(/"pov":\s*"default"/gi, '"pov": "third_person"')
    .replace(/"pov":\s*"normal"/gi, '"pov": "third_person"')
    .replace(/"pov":\s*"standard"/gi, '"pov": "third_person"')
    .replace(/"pov":\s*"objective"/gi, '"pov": "third_person"')
    .replace(/"pov":\s*"subjective"/gi, '"pov": "first_person"')
    .replace(/"pov":\s*"omniscient"/gi, '"pov": "god_eye"')
    .replace(/"pov":\s*"narrator"/gi, '"pov": "third_person"')
    .replace(/"pov":\s*"character"/gi, '"pov": "third_person"')
    .replace(/"pov":\s*"main_character"/gi, '"pov": "third_person"')
    .replace(/"pov":\s*"mc"/gi, '"pov": "third_person"');

  // type 字段规范化（shot type，支持多种变体）
  // 注意：只处理 shot 的 type 字段（在 cinematography 中），不处理 script line 的 type
  normalizedJson = normalizedJson
    .replace(/"type":\s*"说话人"/g, '"type": "speaker"')
    .replace(/"type":\s*"听话人"/g, '"type": "listener"')
    .replace(/"type":\s*"细节"/g, '"type": "detail"')
    .replace(/"type":\s*"环境"/g, '"type": "environment"')
    .replace(/"type":\s*"转场"/g, '"type": "transition"')
    .replace(/"type":\s*"Speaker"/g, '"type": "speaker"')
    .replace(/"type":\s*"Listener"/g, '"type": "listener"')
    .replace(/"type":\s*"Detail"/g, '"type": "detail"')
    .replace(/"type":\s*"Environment"/g, '"type": "environment"')
    .replace(/"type":\s*"Transition"/g, '"type": "transition"')
    // 额外处理 LLM 可能返回的其他变体
    .replace(/"type":\s*"character"/gi, '"type": "speaker"')
    .replace(/"type":\s*"角色"/g, '"type": "speaker"')
    .replace(/"type":\s*"reaction"/gi, '"type": "listener"')
    .replace(/"type":\s*"反应"/g, '"type": "listener"')
    .replace(/"type":\s*"establishing"/gi, '"type": "environment"')
    .replace(/"type":\s*"全景"/g, '"type": "environment"')
    .replace(/"type":\s*"fade"/gi, '"type": "transition"')
    .replace(/"type":\s*"cut"/gi, '"type": "transition"');

  // script line type 字段规范化（narration/dialogue/action/transition）
  // LLM 可能返回 monologue/narration/旁白/对话 等变体
  normalizedJson = normalizedJson
    .replace(/"type":\s*"monologue"/g, '"type": "narration"')
    .replace(/"type":\s*"旁白"/g, '"type": "narration"')
    .replace(/"type":\s*"对白"/g, '"type": "dialogue"')
    .replace(/"type":\s*"对话"/g, '"type": "dialogue"')
    .replace(/"type":\s*"动作"/g, '"type": "action"')
    .replace(/"type":\s*"转场"/g, '"type": "transition"')
    .replace(/"type":\s*"narration"/g, '"type": "narration"')  // 保持原样
    .replace(/"type":\s*"dialogue"/g, '"type": "dialogue"')
    .replace(/"type":\s*"action"/g, '"type": "action"')
    .replace(/"type":\s*"transition"/g, '"type": "transition"');

  // pov 字段规范化（支持多种变体）
  normalizedJson = normalizedJson
    .replace(/"pov":\s*"第一人称"/g, '"pov": "first_person"')
    .replace(/"pov":\s*"第三人称"/g, '"pov": "third_person"')
    .replace(/"pov":\s*"上帝视角"/g, '"pov": "god_eye"')
    .replace(/"pov":\s*"过肩"/g, '"pov": "over_shoulder"')
    .replace(/"pov":\s*"god['\"]s eye view"/gi, '"pov": "god_eye"')
    .replace(/"pov":\s*"god['\"]s eye"/gi, '"pov": "god_eye"')
    .replace(/"pov":\s*"God['\"]s Eye View"/g, '"pov": "god_eye"')
    .replace(/"pov":\s*"God['\"]s Eye"/g, '"pov": "god_eye"')
    .replace(/"pov":\s*"third person"/gi, '"pov": "third_person"')
    .replace(/"pov":\s*"first person"/gi, '"pov": "first_person"')
    .replace(/"pov":\s*"over shoulder"/gi, '"pov": "over_shoulder"')
    .replace(/"pov":\s*"Over-the-shoulder"/g, '"pov": "over_shoulder"')
    .replace(/"pov":\s*"Over the shoulder"/g, '"pov": "over_shoulder"')
    // 处理 POV 前缀格式（LLM 可能带前缀）
    .replace(/"pov":\s*"POV:\s*/gi, '"pov": "')
    .replace(/"pov":\s*"视角：\s*/gi, '"pov": "')
    // 处理默认值
    .replace(/"pov":\s*"default"/gi, '"pov": "third_person"')
    .replace(/"pov":\s*"normal"/gi, '"pov": "third_person"')
    .replace(/"pov":\s*"standard"/gi, '"pov": "third_person"')
    .replace(/"pov":\s*"objective"/gi, '"pov": "third_person"')
    .replace(/"pov":\s*"subjective"/gi, '"pov": "first_person"')
    .replace(/"pov":\s*"omniscient"/gi, '"pov": "god_eye"')
    .replace(/"pov":\s*"narrator"/gi, '"pov": "third_person"')
    .replace(/"pov":\s*"character"/gi, '"pov": "third_person"')
    .replace(/"pov":\s*"main_character"/gi, '"pov": "third_person"')
    .replace(/"pov":\s*"mc"/gi, '"pov": "third_person"');

  const parsed = JSON.parse(normalizedJson);
  try {
    return schema.parse(parsed);
  } catch (zodError: any) {
    // 记录导致错误的实际值
    if (zodError && zodError.issues) {
      const invalidValues = zodError.issues.map((issue: any) => ({
        path: issue.path.join('.'),
        expected: issue.values || issue.message,
        received: getNestedValue(parsed, issue.path),
      }));
      fs.appendFileSync(logFile, `[${new Date().toISOString()}] [DEBUG] Invalid values: ${JSON.stringify(invalidValues, null, 2)}\n`);
    }
    throw zodError;
  }
}

/**
 * 带有 LLM 自我纠错机制的 DashScope 调用包
 *
 * @param params { promptString, systemString, schema, logFile, maxRetries }
 * @returns 经过 Zod 强校验的数据
 */
export async function callDashScopeWithRetry<T>(params: {
  promptString: string;
  systemString?: string;
  schema: ZodSchema<T>;
  logFile: string;
  maxRetries?: number;
}): Promise<T> {
  const fs = require('fs');
  const maxRetries = params.maxRetries || 2;
  let attempts = 0;

  const apiKey = process.env.DASHSCOPE_API_KEY;
  const model = process.env.DASHSCOPE_MODEL || 'qwen3.5-plus';
  const baseURL = 'https://coding.dashscope.aliyuncs.com/v1';

  const messages: { role: string; content: string }[] = [];
  if (params.systemString) {
    messages.push({ role: 'system', content: params.systemString });
  }
  messages.push({ role: 'user', content: params.promptString });

  // 根据 prompt 长度动态调整超时（每 1000 字符约需 25 秒，最低 3 分钟，最高 10 分钟）
  // Stage 1: ~3000 chars → 180s (3 分钟)
  // Stage 2: ~9000+ chars → 300s+ (5 分钟+)
  const promptLength = params.promptString.length;
  const timeout = Math.min(600000, Math.max(180000, promptLength * 25));

  while (attempts <= maxRetries) {
    const ts = new Date().toISOString();
    fs.appendFileSync(params.logFile, `[${ts}] [LLM Call Attempt ${attempts + 1}/${maxRetries + 1}] Starting... (prompt: ${promptLength} chars, timeout: ${timeout}ms)\n`);

    try {
      const startTime = Date.now();

      const response = await axios.post(`${baseURL}/chat/completions`, {
        model,
        messages,
        max_tokens: 8000,
        temperature: 0.7,
        top_p: 0.9,
      }, {
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`,
        },
        timeout,
      });

      const endTime = Date.now();
      const content = response.data.choices[0].message.content;
      fs.appendFileSync(params.logFile, `[${ts}] [LLM Success] Response size: ${content.length}, API latency: ${endTime - startTime}ms\n`);

      // 尝试提取与检验
      try {
        return attemptParseJson<T>(content, params.schema, params.logFile);
      } catch (parseError: any) {
        // 记录解析失败的原始内容前 1000 字符，用于调试
        const jsonMatch = content.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          fs.appendFileSync(params.logFile, `[${ts}] [DEBUG] Raw JSON (first 1000 chars): ${jsonMatch[0].substring(0, 1000)}\n`);
        }
        throw parseError;
      }

    } catch (error: any) {
      const tsErr = new Date().toISOString();
      let errorMessage = error.message;

      // 判断是否来自 Zod 校验导致的错
      if (error && error.issues) {
        const zErr = error as ZodError;
        errorMessage = `Schema 校验失败：${zErr.issues.map(e => e.message).join('; ')}`;
        // 添加更详细的错误日志，包括实际返回的无效值
        fs.appendFileSync(params.logFile, `[${tsErr}] [DEBUG] Full error issues: ${JSON.stringify(zErr.issues, null, 2)}\n`);
      }

      fs.appendFileSync(params.logFile, `[${tsErr}] [LLM Error] parsing/Zod failure: ${errorMessage}\n`);

      if (attempts >= maxRetries) {
        throw new Error(`LLM 输出经过 ${maxRetries} 次自修正后依然无效。最后一次错误：${errorMessage}`);
      }

      // 准备提示 LLM 进行下一次修正
      messages.push({ role: 'assistant', content: "抱歉出现了格式错误，能把错误日志发给我，我来修正并重新输出合法的 JSON 吗？" }); // Mock context
      messages.push({
        role: 'user',
        content: `你刚才输出的 JSON 格式或类型有问题，导致了严重的运行时报错：\n\n【错误信息】\n${errorMessage}\n\n请修改你上的一个回答，严格遵守我之前规定的格式和字段类型（尤其是枚举），**只输出修复后的纯 JSON 字符串，不要输出额外的解释文本**。`
      });

      attempts++;
    }
  }

  throw new Error("无法达到正确的 LLM 返回值");
}
