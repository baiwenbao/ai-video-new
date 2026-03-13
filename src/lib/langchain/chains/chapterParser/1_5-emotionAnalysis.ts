/**
 * Agent 1.5: 情绪分析 Agent - 文案→情绪标签 + 节奏控制
 *
 * 职责：为每句文案标注情绪信息，用于指导后续分镜和配音
 * - 情绪分类（紧张/平静/愤怒/悲伤/喜悦/恐惧）
 * - 情绪强度（0-10 分值）
 * - 节奏控制（slow/normal/fast）
 * - TTS 语速建议
 * - 运镜强度建议
 *
 * 输入：分句文案、角色信息、环境信息
 * 输出：{ emotionalScenes: EmotionalScene[] }
 */

import { PromptTemplate } from '@langchain/core/prompts';
import { RunnableSequence } from '@langchain/core/runnables';
import { z } from 'zod';
import { getLLM } from '@/lib/langchain/config';
import { callDashScopeWithRetry } from './utils';

// ==================== Schema 定义 ====================

/**
 * 情绪类型枚举（保留类型定义供外部使用）
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
const EmotionTypeSchema = z.string();

/**
 * 节奏类型枚举（保留类型定义供外部使用）
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
const PaceTypeSchema = z.string();

/**
 * 运镜强度枚举（保留类型定义供外部使用）
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
const MotionIntensitySchema = z.string();

/**
 * 单个分镜的情绪信息
 */
const EmotionalSceneSchema = z.object({
  sceneNumber: z.number().describe('镜号，与文案 lines 数组索引对应'),
  text: z.string().describe('文案原文'),
  emotion: z.string().describe('情绪类型'),
  intensity: z.number().min(0).max(10).optional().describe('情绪强度（0-10，可选）'),
  pace: z.string().describe('节奏控制'),
  ttsSpeed: z.number().min(0.5).max(2.0).describe('TTS 语速建议（1.0 为正常）'),
  motionIntensity: z.string().describe('运镜强度建议'),
  reason: z.string().describe('判断理由（简短说明）'),
});

/**
 * 情绪分析结果
 */
const EmotionAnalysisOutputSchema = z.object({
  scenes: z.array(EmotionalSceneSchema).describe('分镜情绪列表'),
  overallMood: z.string().describe('整体情绪基调'),
  climax: z.object({
    startScene: z.number().describe('高潮起始镜号'),
    endScene: z.number().describe('高潮结束镜号'),
  }).nullable().optional().describe('情绪高潮区间（如有）'),
});

export type EmotionType = z.infer<typeof EmotionTypeSchema>;
export type PaceType = z.infer<typeof PaceTypeSchema>;
export type MotionIntensity = z.infer<typeof MotionIntensitySchema>;
export type EmotionalScene = z.infer<typeof EmotionalSceneSchema>;
export type EmotionAnalysisOutput = z.infer<typeof EmotionAnalysisOutputSchema>;

// ==================== Prompt 模板 ====================

const EMOTION_ANALYSIS_PROMPT = new PromptTemplate({
  inputVariables: ['lines', 'characters', 'environments'],
  template: `你是专业的情绪分析师，负责为动态漫分镜标注情绪信息。

## 输入文案（逐行）
{lines}

## 角色信息
{characters}

## 环境信息
{environments}

## 情绪分类定义

| 情绪 | 说明 | 典型场景 |
|------|------|----------|
| 紧张 |  suspense、对峙、即将发生冲突 | "他握紧了匕首" |
| 平静 | 日常、叙述、过渡 | "清晨的阳光洒在桌上" |
| 愤怒 | 生气、怒吼、爆发 | "你竟敢背叛我！" |
| 悲伤 | 失落、哭泣、告别 | "眼泪滑落脸颊" |
| 喜悦 | 开心、兴奋、胜利 | "他露出了笑容" |
| 恐惧 | 害怕、惊恐、退缩 | "她吓得后退几步" |
| 惊讶 | 意外、震惊、发现 | "他瞪大了眼睛" |
| 坚定 | 决心、意志、不屈 | "我绝不会放弃" |

## 情绪强度标准（0-10）

| 强度 | 说明 | 示例 |
|------|------|------|
| 0-2 | 微弱情绪，几乎中性 | 旁白叙述 |
| 3-4 | 轻度情绪，日常波动 | 平静对话 |
| 5-6 | 中度情绪，明显感受 | 轻微紧张、小惊讶 |
| 7-8 | 强烈情绪，戏剧冲突 | 愤怒对峙、悲伤哭泣 |
| 9-10 | 极致情绪，高潮爆发 | 生死关头、重大反转 |

## 节奏与语速规则

### 节奏类型（pace）
- **slow**: 悲伤、回忆、抒情场景
- **normal**: 日常叙述、普通对话
- **fast**: 紧张、动作、冲突场景

### TTS 语速建议（ttsSpeed）

**基准语速**：200ms/字（5 字/秒）
**旁白默认倍率**：1.3x（约 6.5 字/秒）
**对话默认倍率**：0.6x（约 3 字/秒，含自然停顿）

**情绪系数**（除以速率倍率）：
| 情绪 | 系数 | 说明 |
|------|-----|------|
| calm (平静) | ÷0.85 | 语速慢 |
| sadness (悲伤) | ÷0.75 | 语速最慢 |
| neutral (中性) | ÷1.0 | 标准语速 |
| anger (愤怒) | ÷1.05 | 语速快 |
| fear (恐惧) | ÷1.05 | 语速稍快 |
| tension (紧张) | ÷1.1 | 语速稍快 |
| excitement (兴奋) | ÷1.15 | 语速快 |

### 运镜强度建议（motionIntensity）
- **low**: 静态镜头、微动（呼吸、眨眼）
- **medium**: 常规运镜（缓慢推进、拉远）
- **high**: 强烈运镜（快速推进、震动、快速摇摄）

## 分析规则

1. **逐句分析**：每句文案独立分析情绪
2. **上下文连贯**：考虑前后句的情绪递进/转折
3. **对话特殊处理**：
   - 说话人情绪优先
   - 考虑对话对象关系
4. **识别高潮区间**：找出情绪最强烈的连续片段

## 输出格式

返回 JSON（严格遵守 EmotionAnalysisOutput 类型定义）：
{{
  "scenes": [
    {{
      "sceneNumber": 1,
      "text": "林风推开门。",
      "emotion": "紧张",
      "intensity": 5,
      "pace": "normal",
      "ttsSpeed": 1.0,
      "motionIntensity": "medium",
      "reason": "推门动作暗示即将发现什么，营造悬念"
    }},
    {{
      "sceneNumber": 2,
      "text": "房间里本应空无一人。",
      "emotion": "平静",
      "intensity": 3,
      "pace": "normal",
      "ttsSpeed": 0.9,
      "motionIntensity": "low",
      "reason": "叙述性旁白，为后续反转铺垫"
    }},
    {{
      "sceneNumber": 3,
      "text": "却坐着一个红裙女人！",
      "emotion": "惊讶",
      "intensity": 8,
      "pace": "fast",
      "ttsSpeed": 1.3,
      "motionIntensity": "high",
      "reason": "意外发现，情绪转折点"
    }}
  ],
  "overallMood": "紧张",
  "climax": {{
    "startScene": 3,
    "endScene": 5
  }}
}}

## 注意事项
1. sceneNumber 从 1 开始，与文案 lines 数组索引 +1 对应
2. emotion 必须是定义的情绪类型之一
3. intensity 必须是 0-10 的整数
4. ttsSpeed 范围 0.5-2.0，保留 1 位小数
5. climax 字段可选，仅在情绪有明显高潮时填写
`,
});

// ==================== Chain 创建 ====================

export function createEmotionAnalysisChain() {
  return RunnableSequence.from([
    {
      lines: (input: {
        lines: string[];
        characters?: string;
        environments?: string;
      }) => input.lines,
      characters: (input: {
        lines: string[];
        characters?: string;
        environments?: string;
      }) => input.characters || '暂无角色信息',
      environments: (input: {
        lines: string[];
        characters?: string;
        environments?: string;
      }) => input.environments || '暂无环境信息',
    },
    EMOTION_ANALYSIS_PROMPT,
    getLLM(),
    (output: { content: string } | string) => {
      const content = typeof output === 'string' ? output : output.content;

      // 提取 JSON
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error(`情绪分析失败，未找到 JSON: ${content.substring(0, 200)}...`);
      }

      try {
        const parsed = JSON.parse(jsonMatch[0]);
        return EmotionAnalysisOutputSchema.parse(parsed);
      } catch (error) {
        if (error instanceof z.ZodError) {
          throw new Error(
            `情绪分析验证失败：${error.issues.map((e) => e.message).join(', ')}`
          );
        }
        throw error;
      }
    },
  ]);
}

/**
 * 生成情绪分析结果
 *
 * @param lines - 分句文案数组
 * @param characters - 角色信息（可选）
 * @param environments - 环境信息（可选）
 * @returns 情绪分析结果
 */
export async function analyzeEmotions(
  lines: string[],
  characters?: string,
  environments?: string
): Promise<EmotionAnalysisOutput> {
  const fs = require('fs');
  const path = require('path');
  const logFile = path.join(process.cwd(), 'parse-emotion.log');
  const ts = new Date().toISOString();

  fs.appendFileSync(logFile, `[${ts}] [analyzeEmotions] Starting...\n`);

  try {
    const promptValue = await EMOTION_ANALYSIS_PROMPT.format({
      lines: lines.join('\n'),
      characters: characters || '暂无角色信息',
      environments: environments || '暂无环境信息',
    });

    const promptString = typeof promptValue === 'string' ? promptValue : JSON.stringify(promptValue);

    fs.appendFileSync(logFile, `[${ts}] [analyzeEmotions] Prompt length: ${promptString.length}\n`);

    const validated = await callDashScopeWithRetry<EmotionAnalysisOutput>({
      promptString,
      schema: EmotionAnalysisOutputSchema,
      logFile,
      maxRetries: 2
    });

    fs.appendFileSync(logFile, `[${ts}] [analyzeEmotions] Success\n`);
    return validated;
  } catch (error) {
    fs.appendFileSync(logFile, `[${ts}] [analyzeEmotions] Error: ${error instanceof Error ? error.message : String(error)}\n`);
    throw error;
  }
}

// 导出 chain 实例
export const emotionAnalysisChain = createEmotionAnalysisChain();
