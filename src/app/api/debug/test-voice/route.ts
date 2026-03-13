import { NextResponse } from 'next/server';
import { selectVoiceForCharacter } from '@/lib/services/voiceSelector';
import { getLLM } from '@/lib/langchain/config';
import { ChatPromptTemplate } from '@langchain/core/prompts';
import { getVoiceListForLLM } from '@/lib/constants/voices';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { character } = body;

    const voiceList = getVoiceListForLLM();
    const prompt = ChatPromptTemplate.fromTemplate(`你是一个专业的配音导演。请根据角色信息选择最合适的音色。

## 可用音色列表（voiceType | 名称 | 描述 | 适用标签）
${voiceList}

## 选择规则
1. 根据角色性别选择音色类别（男声/女声）
2. 根据角色年龄选择年龄段音色（少年/青年/中年/老年）
3. 根据角色性格特征选择匹配音色（如：沉稳→沉稳男声，活泼→活力少女）
4. 反派角色选择阴沉或傲慢的音色

## 角色信息
- 姓名：{name}
- 描述：{description}
- 特征标签：{traits}
- 角色类型：{role}

## 输出格式
返回 JSON 格式：
{
  "voiceType": "选择的 voiceType",
  "reason": "选择理由（简短说明）"
}

## 重要提示
- 必须严格返回纯 JSON 格式，不要有任何其他文字
- voiceType 必须选择上面列表中明确列出的 voiceType 值

## 输出（必须是纯 JSON 格式，无额外文字）：`);

    const llm = getLLM();
    const chain = prompt.pipe(llm);
    const traits = Array.isArray(character.traits) && character.traits.length > 0
      ? character.traits.join('、')
      : '无';

    const result = await chain.invoke({
      name: character.name,
      description: character.description,
      traits,
      role: character.role || 'minor',
    });

    const content = typeof result === 'string' ? result : String(result.content);

    const voice = await selectVoiceForCharacter(character);

    return NextResponse.json({
      success: true,
      voice,
      llmRawResponse: content,
      llmResponseLength: content.length,
      debug: {
        character,
        formattedTraits: traits,
      },
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : String(error) },
      { status: 500 }
    );
  }
}
