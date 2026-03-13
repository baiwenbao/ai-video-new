/**
 * 音色选择服务
 * 根据角色信息自动选择合适的 TTS 音色
 */

import { ChatPromptTemplate } from '@langchain/core/prompts';
import { getLLM } from '@/lib/langchain/config';
import {
  VOICE_LIBRARY,
  getVoiceListForLLM,
  getVoiceConfig,
  type VoiceConfig,
} from '@/lib/constants/voices';

/**
 * 角色信息（用于音色选择）
 */
export interface CharacterInfo {
  name: string;
  description: string;
  traits?: string[];
  role?: 'protagonist' | 'supporting' | 'minor' | 'antagonist';
}

/**
 * LLM 返回的音色选择结果
 */
interface VoiceSelectionResult {
  voiceType: string;
  reason: string;
}

/**
 * 默认音色（男青年阳光音）
 */
const DEFAULT_VOICE = VOICE_LIBRARY.male_youth_sunny;

/**
 * 构建音色选择的 prompt
 */
function buildVoiceSelectionPrompt(): ChatPromptTemplate {
  const voiceList = getVoiceListForLLM();

  return ChatPromptTemplate.fromTemplate(`你是一个专业的配音导演。请根据角色信息选择最合适的音色。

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
{{
  "voiceType": "选择的 voiceType",
  "reason": "选择理由（简短说明）"
}}

## 重要提示
- 必须严格返回纯 JSON 格式，不要有任何其他文字
- voiceType 必须选择上面列表中明确列出的 voiceType 值

## 输出（必须是纯 JSON 格式，无额外文字）：`);
}

/**
 * 解析 LLM 返回的音色选择结果
 */
function parseVoiceSelectionResult(content: string): VoiceSelectionResult | null {
  try {
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return null;

    const parsed = JSON.parse(jsonMatch[0]) as VoiceSelectionResult;

    if (!parsed || typeof parsed.voiceType !== 'string' || typeof parsed.reason !== 'string') {
      return null;
    }

    return parsed;
  } catch {
    return null;
  }
}

/**
 * 验证 voiceType 是否有效
 */
function validateVoiceType(voiceType: string): VoiceConfig | null {
  const config = getVoiceConfig(voiceType);
  return config || null;
}

/**
 * 为角色选择合适的音色
 */
export async function selectVoiceForCharacter(character: CharacterInfo): Promise<VoiceConfig> {
  const prompt = buildVoiceSelectionPrompt();
  const llm = getLLM();
  const chain = prompt.pipe(llm);

  const formattedTraits =
    Array.isArray(character.traits) && character.traits.length > 0
      ? character.traits.join('、')
      : '无';

  try {
    const result = await chain.invoke({
      name: character.name,
      description: character.description,
      traits: formattedTraits,
      role: character.role || 'minor',
    });

    const content = typeof result === 'string' ? result : String(result.content);
    console.log(`[voiceSelector] Character "${character.name}" LLM raw response:`, content.substring(0, 500));
    const selection = parseVoiceSelectionResult(content);
    console.log(
      `[voiceSelector] Character "${character.name}" Parsed selection:`,
      selection
    );

    if (selection) {
      console.log(`[voiceSelector] Character "${character.name}" LLM selection:`, {
        voiceType: selection.voiceType,
        reason: selection.reason,
      });
      const validatedVoice = validateVoiceType(selection.voiceType);
      if (validatedVoice) {
        return validatedVoice;
      }
    }

    // LLM 返回的 voiceType 无效，使用默认音色
    console.warn(
      `[voiceSelector] Invalid voiceType "${selection?.voiceType}" for character "${character.name}", using default`
    );
    return DEFAULT_VOICE;
  } catch (error) {
    // LLM 调用失败，返回默认音色
    console.error(
      `[voiceSelector] LLM error for character "${character.name}":`,
      error instanceof Error ? error.message : String(error)
    );
    return DEFAULT_VOICE;
  }
}
