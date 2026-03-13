import { PromptTemplate } from '@langchain/core/prompts';
import { RunnableSequence } from '@langchain/core/runnables';
import { z } from 'zod';
import { getLLM } from '@/lib/langchain/config';

/**
 * 黄金 3 秒钩子生成器
 *
 * 作用：在视频开头 3 秒内抓住用户注意力
 * 基于爆款动态漫数据分析，前 3 秒完播率需 > 65%
 */

const HookGeneratorSchema = z.object({
  // 开场钩子（3 秒内）
  openingHook: z.string(),  // 15-30 字，冲击力强

  // 钩子类型
  hookType: z.enum([
    '冲突开场',   // "你敢信？我竟然被退婚了！"
    '悬念开场',   // "那一刻，他知道了隐藏 18 年的秘密"
    '反转开场',   // "所有人都以为他死了，直到..."
    '金句开场',   // "这世道，强者为尊，弱者如蚁"
    '视觉冲击',   // "万丈光芒从他一指间爆发"
  ]),

  // 配合的画面描述
  visualDescription: z.string(),  // 用于生成开场画面

  // 配合的音效
  soundEffect: z.string(),  // 如："爆炸声"、"惊雷声"
});

const hookGeneratorPrompt = new PromptTemplate({
  inputVariables: ['novelContent'],
  template: `你是一个短视频爆款钩子专家。

请分析小说内容，生成一个能在 3 秒内抓住用户的开场钩子。

爆款钩子特征：
1. **前 3 秒完播率 > 65%**：必须瞬间抓住注意力
2. **情绪冲击强**：爽/燃/虐/甜，引发情绪共鸣
3. **悬念/冲突/反转**：让人想继续看下去
4. **适合视觉化**：能生成震撼的开场画面

可用钩子类型：
- 冲突开场：直接引语或强烈情绪表达
- 悬念开场：留下疑问，引发好奇
- 反转开场：前后反差大，出人意料
- 金句开场：富有哲理，朗朗上口
- 视觉冲击：画面感强烈，适合生图

小说内容：{novelContent}

输出 JSON 格式：
{
  "openingHook": "开场白（15-30 字）",
  "hookType": "冲突开场 | 悬念开场 | 反转开场 | 金句开场 | 视觉冲击",
  "visualDescription": "配合的画面描述（用于 AI 生图）",
  "soundEffect": "配合的音效（如：爆炸声、惊雷声、剑鸣声）"
}`,
});

export const hookGeneratorChain = RunnableSequence.from([
  {
    novelContent: (input: { novelContent: string }) => input.novelContent,
  },
  hookGeneratorPrompt,
  getLLM(),
  {
    parse: (output: { content: string } | string) => {
      const content = typeof output === 'string' ? output : output.content;
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        return HookGeneratorSchema.parse(parsed);
      }
      throw new Error('无法解析钩子生成器输出');
    },
  },
]);

export interface HookResult {
  openingHook: string;
  hookType: string;
  visualDescription: string;
  soundEffect: string;
}

/**
 * 生成黄金 3 秒钩子
 * @param novelContent 小说内容
 * @returns 钩子结果
 */
export async function generateHook(novelContent: string): Promise<HookResult> {
  const result = await hookGeneratorChain.invoke({ novelContent }) as { parse: HookResult };
  return result.parse;
}

/**
 * 为章节生成开场钩子并集成到解析结果
 * @param novelContent 小说内容
 * @param parsedChapter 已解析的章节
 * @returns 包含钩子信息的增强章节
 */
export async function enhanceChapterWithHook(
  novelContent: string,
  parsedChapter: { title: string; summary: string; [key: string]: unknown }
): Promise<typeof parsedChapter & { openingHook?: HookResult }> {
  try {
    const hook = await generateHook(novelContent);
    return {
      ...parsedChapter,
      openingHook: hook,
    };
  } catch (error) {
    console.error('[generateHook] 生成失败:', error);
    return parsedChapter;
  }
}
