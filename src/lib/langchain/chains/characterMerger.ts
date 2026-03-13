import { PromptTemplate } from '@langchain/core/prompts';
import { RunnableSequence } from '@langchain/core/runnables';
import { z } from 'zod';
import { getLLM } from '@/lib/langchain/config';

const MergedCharacterSchema = z.object({
  name: z.string(),
  description: z.string(),
  type: z.enum(['protagonist', 'major', 'minor', 'narrator']),
  firstAppearance: z.number(),
  appearanceCount: z.number(),
  outfits: z.array(z.string()),
  voiceSuggestion: z.string().optional(),
});

export type MergedCharacter = z.infer<typeof MergedCharacterSchema>;

const mergePrompt = PromptTemplate.fromTemplate(`
你是一个角色分析专家。请合并以下来自不同章节的角色信息，创建统一的角色档案。

## 角色信息列表
{characterData}

## 输出格式
返回 JSON 格式：
{{
  "name": "角色名（统一命名）",
  "description": "合并后的角色描述（综合各章节信息）",
  "type": "protagonist",
  "firstAppearance": 1,
  "appearanceCount": 10,
  "outfits": ["服装1", "服装2"],
  "voiceSuggestion": "音色建议"
}}

## 规则
1. type: protagonist（主角）, major（重要配角）, minor（小配角）, narrator（旁白）
2. firstAppearance: 首次出现的章节号（最小值）
3. appearanceCount: 出现总次数
4. outfits: 合并所有章节中提到的服装
5. 统一角色名（处理可能的别名）

## 输出（仅 JSON）：
`);

export const mergeCharacterChain = RunnableSequence.from([
  {
    characterData: (input: { characters: Array<{ name: string; description: string; chapter: number; outfit?: string }> }) =>
      JSON.stringify(input.characters, null, 2),
  },
  mergePrompt,
  getLLM(),
  {
    parse: (output: { content: string } | string): MergedCharacter => {
      const content = typeof output === 'string' ? output : output.content;
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        return MergedCharacterSchema.parse(JSON.parse(jsonMatch[0]));
      }
      throw new Error('Failed to parse merged character output');
    },
  },
]);

interface RawCharacter {
  name: string;
  description: string;
  chapter: number;
  outfit?: string;
  voiceSuggestion?: string;
}

export function mergeCharactersByName(characters: RawCharacter[]): Map<string, RawCharacter[]> {
  const grouped = new Map<string, RawCharacter[]>();
  
  for (const char of characters) {
    const normalizedName = char.name.trim().toLowerCase();
    let matched = false;
    
    for (const [key, list] of grouped) {
      if (key === normalizedName || areSameCharacter(key, normalizedName)) {
        list.push(char);
        matched = true;
        break;
      }
    }
    
    if (!matched) {
      grouped.set(normalizedName, [char]);
    }
  }
  
  return grouped;
}

function areSameCharacter(name1: string, name2: string): boolean {
  const commonAliases: Record<string, string[]> = {
    '顾玄': ['顾玄', '玄儿'],
  };
  
  for (const aliases of Object.values(commonAliases)) {
    if (aliases.some(a => name1.includes(a.toLowerCase())) && aliases.some(a => name2.includes(a.toLowerCase()))) {
      return true;
    }
  }
  
  return false;
}

export async function mergeAllCharacters(
  charactersByChapter: Array<{ chapter: number; characters: RawCharacter[] }>
): Promise<MergedCharacter[]> {
  const allCharacters = charactersByChapter.flatMap(c =>
    c.characters.map(char => ({ ...char, chapter: c.chapter }))
  );
  
  const grouped = mergeCharactersByName(allCharacters);
  const merged: MergedCharacter[] = [];
  
  for (const [, group] of grouped) {
    const descriptions = group.map(g => g.description).filter(Boolean);
    const outfits = [...new Set(group.map(g => g.outfit).filter(Boolean))] as string[];
    const chapters = group.map(g => g.chapter);
    const voiceSuggestions = group.map(g => g.voiceSuggestion).filter(Boolean);
    
    merged.push({
      name: group[0].name,
      description: descriptions.join('；'),
      type: group.length > 5 ? 'protagonist' : group.length > 2 ? 'major' : 'minor',
      firstAppearance: Math.min(...chapters),
      appearanceCount: group.length,
      outfits,
      voiceSuggestion: voiceSuggestions[0],
    });
  }
  
  return merged.sort((a, b) => b.appearanceCount - a.appearanceCount);
}
