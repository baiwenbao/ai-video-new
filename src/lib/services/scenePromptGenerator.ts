import { PromptTemplate } from '@langchain/core/prompts';
import { RunnableSequence } from '@langchain/core/runnables';
import { StringOutputParser } from '@langchain/core/output_parsers';
import { getLLM } from '@/lib/langchain/config';

interface GenerateScenePromptResult {
  success: boolean;
  prompt?: string;
  error?: string;
}

/**
 * 根据场景描述生成图片提示词
 * 当用户没有提供参考图时，自动根据 description 生成 AI 图片提示词
 */
export async function generateSceneImagePrompt(
  sceneName: string,
  sceneDescription: string,
  stylePositive: string = '动漫风格，高清细节，电影级光影',
  styleNegative: string = '模糊，低质量，变形，多余的手指'
): Promise<GenerateScenePromptResult> {
  try {
    const llm = getLLM();

    const promptTemplate = PromptTemplate.fromTemplate(`
你是一个专业的场景图片提示词生成专家。根据场景名称和描述，生成适合 AI 图像生成模型的详细提示词。

场景名称：{sceneName}
场景描述：{sceneDescription}

要求：
1. 根据场景描述展开细节，包括：建筑风格、色彩、光影、氛围、季节天气等
2. 如果是室内场景，描述家具布置、装饰物品
3. 如果是室外场景，描述自然环境、天空、地形
4. 添加适合的艺术风格描述
5. 使用**中文**生成提示词，描述要生动详细，包含视觉元素、色彩、光影效果
6. 控制在 80-150 字以内

艺术风格正向提示词：{stylePositive}
艺术风格负向提示词：{styleNegative}

输出格式：
只输出生成的场景描述提示词，不要包含任何其他解释或说明。
`);

    const chain = RunnableSequence.from([
      promptTemplate,
      llm,
      new StringOutputParser(),
    ]);

    const result = await chain.invoke({
      sceneName,
      sceneDescription,
      stylePositive,
      styleNegative,
    });

    return {
      success: true,
      prompt: result.trim(),
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : '生成场景提示词失败',
    };
  }
}
