import { PromptTemplate } from '@langchain/core/prompts';
import { RunnableSequence } from '@langchain/core/runnables';
import { z } from 'zod';
import { getLLM } from '@/lib/langchain/config';

const VisualTraitsSchema = z.object({
  name: z.string(),
  basePrompt: z.string(),
  traits: z.object({
    appearance: z.string(),
    ageApparent: z.string(),
    distinctiveFeatures: z.array(z.string()),
    temperament: z.string(),
  }),
  outfits: z.array(z.object({
    name: z.string(),
    description: z.string(),
  })),
});

export type CharacterVisualTraits = z.infer<typeof VisualTraitsSchema>;

const visualTraitsPrompt = PromptTemplate.fromTemplate(`
你是一个专业的角色视觉设计师。根据以下角色信息和风格要求，生成统一的视觉特征描述。

## 角色信息
- 名称: {name}
- 描述: {description}
- 服装: {outfit}
- 出现章节: {chapters}

## 风格要求
{stylePrompt}

## 输出格式
返回 JSON 格式：
{{
  "name": "角色名",
  "basePrompt": "统一的视觉描述提示词，用于AI生图",
  "traits": {{
    "appearance": "外貌特征描述",
    "ageApparent": "外观年龄",
    "distinctiveFeatures": ["标志性特征1", "标志性特征2"],
    "temperament": "气质描述"
  }},
  "outfits": [
    {{
      "name": "服装名称",
      "description": "服装详细描述"
    }}
  ]
}}

## 规则
1. basePrompt 要具体、可复现，用于保持角色在不同场景中的一致性
2. **必须遵守风格要求**：发型、服装、饰品等所有视觉元素都要符合风格提示
3. distinctiveFeatures 列出3-5个标志性特征
4. 根据描述推断外观年龄
5. 如有多种服装，分别描述

## 输出（仅 JSON）：
`);

interface VisualTraitsInput {
  name: string;
  description: string;
  outfit?: string;
  chapters?: string;
  stylePrompt?: string;
}

export const visualTraitsChain = RunnableSequence.from([
  {
    name: (input: VisualTraitsInput) => input.name,
    description: (input: VisualTraitsInput) => input.description,
    outfit: (input: VisualTraitsInput) => input.outfit || '默认服装',
    chapters: (input: VisualTraitsInput) => input.chapters || '多个章节',
    stylePrompt: (input: VisualTraitsInput) => input.stylePrompt || '',
  },
  visualTraitsPrompt,
  getLLM(),
  {
    parse: (output: { content: string } | string): CharacterVisualTraits => {
      const content = typeof output === 'string' ? output : output.content;
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        return VisualTraitsSchema.parse(JSON.parse(jsonMatch[0]));
      }
      throw new Error('Failed to parse visual traits output');
    },
  },
]);

export async function generateVisualTraitsBatch(
  characters: Array<{ name: string; description: string; outfit?: string; chapters?: string }>,
  stylePrompt?: string
): Promise<CharacterVisualTraits[]> {
  const results = await Promise.all(
    characters.map(async char => {
      const result = await visualTraitsChain.invoke({
        name: char.name,
        description: char.description,
        outfit: char.outfit,
        chapters: char.chapters,
        stylePrompt: stylePrompt || '',
      });
      return result.parse;
    })
  );
  return results;
}
