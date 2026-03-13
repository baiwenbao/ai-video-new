import { PromptTemplate } from '@langchain/core/prompts';
import { RunnableSequence } from '@langchain/core/runnables';
import { z } from 'zod';
import { getLLM } from '@/lib/langchain/config';
import type { ParsedChapter } from './chapterParser';

/**
 * 名场面生成器
 *
 * 识别/设计适合截取传播的"名场面"
 * 名场面特征：台词金句化、视觉冲击强、情绪价值高、传播欲望强
 */

const ViralSceneSchema = z.object({
  // 名场面类型
  type: z.enum([
    '打脸时刻',    // "三十年河东，三十年河西"
    '装逼时刻',    // "我有一剑，可斩天上仙"
    '深情时刻',    // "就算与全世界为敌，我也要保护你"
    '爆发时刻',    // "今日，我要逆天改命！"
    '反转时刻',    // "没想到吧，我才是幕后之人"
  ]),

  // 名场面台词（适合做 GIF/截图）
  quote: z.string(),  // 10-20 字，朗朗上口

  // 画面描述
  visualDescription: z.string(),

  // 情绪冲击点
  emotionImpact: z.string(),

  // 适合传播的理由
  viralReason: z.string(),

  // 场景索引
  sceneIndex: z.number(),
});

const viralSceneGeneratorPrompt = new PromptTemplate({
  inputVariables: ['novelContent', 'parsedChapter'],
  template: `你是一个爆款短视频策划专家。

请从小说章节中识别或设计 1-2 个"名场面"，这些场面应该：

## 名场面特征

1. **台词金句化**：10-20 字，朗朗上口，适合做字幕/GIF
2. **视觉冲击强**：画面有冲击力，适合截图
3. **情绪价值高**：爽/燃/虐/甜，能引发情绪共鸣
4. **传播欲望强**：用户看了想分享给朋友

## 名场面类型

- **打脸时刻**：主角被轻视后反击，如"三十年河东，三十年河西"
- **装逼时刻**：主角展现强大实力，如"我有一剑，可斩天上仙"
- **深情时刻**：主角表达深情，如"就算与全世界为敌，我也要保护你"
- **爆发时刻**：主角爆发潜力，如"今日，我要逆天改命！"
- **反转时刻**：剧情反转，如"没想到吧，我才是幕后之人"

## 经典名场面示例

- "莫欺少年穷！"（斗破苍穹）
- "我命由我不由天！"（哪吒）
- "三年之约，我必赴约！"
- "这婚，我退定了！"
- "你敢动她试试！"

## 输入数据

小说内容：{novelContent}
章节解析：{parsedChapter}

## 输出格式

输出 JSON 数组格式（包含 1-2 个名场面）：
[
  {{
    "type": "打脸时刻 | 装逼时刻 | 深情时刻 | 爆发时刻 | 反转时刻",
    "quote": "名场面台词（10-20 字）",
    "visualDescription": "画面描述（用于 AI 生图）",
    "emotionImpact": "情绪冲击点（如：爽感爆棚、热血沸腾）",
    "viralReason": "为什么能火（如：台词金句化、适合做 GIF）",
    "sceneIndex": 场景索引（从 0 开始）
  }}
]`,
});

export const viralSceneGeneratorChain = RunnableSequence.from([
  {
    novelContent: (input: { novelContent: string; parsedChapter: ParsedChapter | string }) => input.novelContent,
    parsedChapter: (input: { novelContent: string; parsedChapter: ParsedChapter | string }) => {
      if (typeof input.parsedChapter === 'string') {
        return input.parsedChapter;
      }
      return JSON.stringify(input.parsedChapter);
    },
  },
  viralSceneGeneratorPrompt,
  getLLM(),
  {
    parse: (output: { content: string } | string) => {
      const content = typeof output === 'string' ? output : output.content;
      const jsonMatch = content.match(/\[[\s\S]*\]/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        return z.array(ViralSceneSchema).parse(parsed);
      }
      throw new Error('无法解析名场面生成器输出');
    },
  },
]);

export interface ViralScene {
  type: string;
  quote: string;
  visualDescription: string;
  emotionImpact: string;
  viralReason: string;
  sceneIndex: number;
}

/**
 * 生成名场面
 * @param novelContent 小说内容
 * @param parsedChapter 已解析的章节
 * @returns 名场面数组
 */
export async function generateViralScenes(
  novelContent: string,
  parsedChapter: ParsedChapter
): Promise<ViralScene[]> {
  const result = await viralSceneGeneratorChain.invoke({ novelContent, parsedChapter }) as { parse: ViralScene[] };
  return result.parse;
}

/**
 * 为章节生成名场面并集成到解析结果
 * @param novelContent 小说内容
 * @param parsedChapter 已解析的章节
 * @returns 包含名场面信息的增强章节
 */
export async function enhanceChapterWithViralScenes(
  novelContent: string,
  parsedChapter: ParsedChapter
): Promise<ParsedChapter & { viralScenes?: ViralScene[] }> {
  try {
    const viralScenes = await generateViralScenes(novelContent, parsedChapter);
    return {
      ...parsedChapter,
      viralScenes,
    };
  } catch (error) {
    console.error('[generateViralScenes] 生成失败:', error);
    return parsedChapter;
  }
}

/**
 * 为场景添加名场面标记
 * @param scenes 场景数组
 * @param viralScenes 名场面数组
 * @returns 带名场面标记的场景数组
 */
export function markViralScenes(
  scenes: Array<{ [key: string]: unknown }>,
  viralScenes: ViralScene[]
): Array<typeof scenes[number] & { isViral?: boolean; viralInfo?: ViralScene }> {
  return scenes.map((scene, index) => {
    const viralScene = viralScenes.find(vs => vs.sceneIndex === index);
    if (viralScene) {
      return {
        ...scene,
        isViral: true,
        viralInfo: viralScene,
      };
    }
    return scene;
  });
}
