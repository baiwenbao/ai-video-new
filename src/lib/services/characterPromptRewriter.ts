import { PromptTemplate } from '@langchain/core/prompts';
import { RunnableSequence } from '@langchain/core/runnables';
import { StringOutputParser } from '@langchain/core/output_parsers';
import { getLLM } from '@/lib/langchain/config';
import type { StylePromptConfig } from './styleService';
import type { CharacterVisualTraits } from '@/lib/langchain/chains/visualTraits';

interface RewritePromptResult {
  success: boolean;
  prompt?: string;
  error?: string;
}

export async function rewriteCharacterPromptWithStyle(
  oldPrompt: string,
  stylePromptConfig: StylePromptConfig,
  traits: CharacterVisualTraits | unknown
): Promise<RewritePromptResult> {
  try {
    const llm = getLLM();

    const promptTemplate = PromptTemplate.fromTemplate(`
你是一个专业的角色提示词重写专家。你的任务是根据新的艺术风格，将现有的角色描述重写为适合该风格的提示词。

原始角色描述：
{oldPrompt}

角色视觉特征：
{traits}

新的艺术风格正向提示词：
{stylePositive}

新的艺术风格负向提示词：
{styleNegative}

 要求：
1. **全面替换**：将所有外貌、服饰、饰品、道具、妆容等**所有视觉元素**从现代风格改为古装玄幻风格
2. **发型必须修改**：short hair → 古装发髻/长发束发；modern hair → 古装发型
3. **服装必须修改**：worker/jacket/shirt/pants → hanfu/长袍/古装衣饰；modern clothes → 古装
4. **饰品必须修改**：watch/phone/glasses → 玉佩/发簪/古装饰品；modern accessories → 古代饰品
5. **道具必须修改**：modern tools → 古代法器/兵器/道具
6. **妆容必须修改**：modern makeup → 古装妆容
7. **保留核心特征**：年龄、面部特征、皮肤质感、表情气质、体型特征
8. 将新风格的关键词自然融入到整个描述中
9. 生成的人物描述应该像真实的照片一样细节丰富
10. 使用**中文**输出，描述要简洁但完整，控制在 80-150 字以内

输出格式：
只输出重写后的角色描述，不要包含任何其他解释或说明。
`);

    const chain = RunnableSequence.from([
      promptTemplate,
      llm,
      new StringOutputParser(),
    ]);

    const newPrompt = await chain.invoke({
      oldPrompt,
      traits: JSON.stringify(traits, null, 2),
      stylePositive: stylePromptConfig.positive,
      styleNegative: stylePromptConfig.negative
    });

    const trimmedPrompt = newPrompt.trim();

    return {
      success: true,
      prompt: trimmedPrompt
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : '生成提示词失败'
    };
  }
}
