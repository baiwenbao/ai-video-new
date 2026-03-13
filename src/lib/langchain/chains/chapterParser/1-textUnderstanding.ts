/**
 * Stage 1: Text Understanding Layer - 文本理解层
 *
 * 合并原 Agent 0+1+1.5 的功能：
 * - 元素提取（角色、环境）
 * - 文案分句
 * - 情绪分析
 *
 * 输出：EntityLayer + ScriptLayer
 */

import { PromptTemplate } from '@langchain/core/prompts';
import { z } from 'zod';
import { callDashScopeWithRetry } from './utils';
import {
  EntityLayerSchema,
  ScriptLayerSchema,
} from './types.ir';

// ==================== Schema 定义 ====================

/**
 * 文本理解层输出 Schema
 */
const TextUnderstandingOutputSchema = z.object({
  entities: EntityLayerSchema,
  script: ScriptLayerSchema,
});

export type TextUnderstandingOutput = z.infer<typeof TextUnderstandingOutputSchema>;

// ==================== Prompt 模板 ====================

const TEXT_UNDERSTANDING_PROMPT = new PromptTemplate({
  inputVariables: ['novelContent', 'characterLibrary', 'environmentLibrary'],
  template: `你是动态漫内容分析师。

## 输入
- 原文：{novelContent}
- 已有角色：{characterLibrary}
- 已有环境：{environmentLibrary}

---

## 任务 1：元素提取

### 角色提取
- ✅ 提取：有名称/身份的角色（"顾玄"、"青云宗宗主"）
- ❌ 不提取：群体（"弟子们"、"众人"）
- 新角色必须生成 visualTraits 和 basePrompt

**visualTraits**（必须包含全部 4 个字段）：
- appearance: 外貌描述（发型、五官、体型）
- ageApparent: 青年/中年/老年
- distinctiveFeatures: 显著特征数组（服饰、配饰、标记）
- temperament: 气质（威严、阴冷、温润等）

**basePrompt（角色三视图）**：
【角色设计三视图，纯白色背景，从左到右三个全身站姿：正面、侧面、背面。
{{角色背景}}。{{性别}}，{{年龄段}}，{{发型发色}}，{{五官特征}}。
{{服装款式}}，{{配饰/道具}}。清晰线条，无文字，无多余人物。】

### 环境提取
- ✅ 提取：具体场所（"顾家祠堂"、"青云宗大殿"）
- ❌ 不提取：笼统场所（"街道"、"房间"）

**environmentPrompt（场景概念图）**：
【场景概念设计，{{场景背景}}。{{建筑/环境要素}}。
{{光源：方向 + 类型}}，{{时间段}}。清晰线条，无人物，无文字。】

---

## 任务 2：文案分句

### 分句规则
- 按句号/问号/感叹号分句
- 超长句必须拆分（按语义断点）
- 语义连贯的超短句（≤5 字）可合并
- 场景转换词（"突然"、"此时"、"来到"）强制分镜
- 隐式主语必须补全角色名

**保留**：心理描写、环境描写、动作描写
**删除**：纯修辞句、无关冗长铺陈

**对话格式**："角色名：对话内容"

---

## 任务 3：情绪分析

### 情绪类型（8 种，必须精确匹配）
tension（紧张）, calm（平静）, anger（愤怒）, sadness（悲伤）, joy（喜悦）, fear（恐惧）, surprise（惊讶）, determination（坚定）

### 情绪强度（0-10）
- 0-2: 微弱（旁白叙述）
- 3-4: 轻度（平静对话）
- 5-6: 中度（紧张/惊讶/小波动）
- 7-8: 强烈（对峙/愤怒/哭泣）
- 9-10: 极致（生死关头/重大反转）

### pace（节奏）
- slow: 悲伤/回忆/抒情（ttsSpeed: 0.7-0.85）
- normal: 日常叙述/普通对话（ttsSpeed: 0.9-1.1）
- fast: 紧张/动作/冲突（ttsSpeed: 1.05-1.2）

### ttsSpeed（TTS 语速倍率）
- 基准：200ms/字
- 旁白默认 1.3x，对话默认 0.6x
- 根据情绪调整：calm/sadness→慢，joy/tension→快

### motionIntensity（运镜强度）
- low: 静态为主（breathing/blinking）
- medium: 常规运镜（缓慢推进/拉远）
- high: 强烈运镜（快速推进/震动/动态）

### climax（高潮区间）
找出 intensity >= 7 的连续行，填写 startIndex 和 endIndex

---

## 输出格式

JSON（严格遵守 Schema）：

{{
  "entities": {{
    "characters": [{{
      "name": "顾德海",
      "description": "顾家验灵长老",
      "traits": ["严肃", "公正"],
      "role": "supporting",
      "visualTraits": {{
        "appearance": "面容严肃，眼神锐利如鹰",
        "ageApparent": "中年",
        "distinctiveFeatures": ["长老服饰", "手持验灵玉璧"],
        "temperament": "威严、沉稳"
      }},
      "basePrompt": "角色设计三视图，纯白色背景，三个全身站姿：正面、侧面、背面。\\n顾家验灵长老。男性，中年，黑色长发束髻，面容严肃。\\n深紫色长老道袍，手持验灵玉璧。清晰线条，无文字。"
    }}],
    "environments": [{{
      "name": "顾家祠堂",
      "description": "古风祠堂内部，青砖灰瓦，香烟缭绕",
      "environmentPrompt": "场景概念设计，顾家祠堂。室内，青砖灰瓦，朱红廊柱。\\n光源：烛光（暖黄）+ 月光（冷蓝），深夜。清晰线条，无人物，无文字。"
    }}]
  }},
  "script": {{
    "lines": [
      {{
        "index": 0,
        "type": "narration",
        "text": "顾家验灵殿内，气氛庄严肃穆。",
        "emotion": {{
          "type": "calm",
          "intensity": 3,
          "pace": "normal",
          "ttsSpeed": 1.0,
          "motionIntensity": "low",
          "reason": "开场叙述"
        }}
      }},
      {{
        "index": 1,
        "type": "dialogue",
        "speaker": "顾德海",
        "text": "顾德海说：经脉闭塞，万中无一。",
        "emotion": {{
          "type": "surprise",
          "intensity": 6,
          "pace": "normal",
          "ttsSpeed": 0.9,
          "motionIntensity": "medium",
          "reason": "发现异常体质"
        }}
      }}
    ],
    "overallMood": "紧张",
    "climax": {{ "startIndex": 5, "endIndex": 8 }}
  }}
}}

## 注意事项
1. characters/environments 可为空数组（无新角色/环境时）
2. lines 至少 1 句
3. type: narration/dialogue/action/transition（必须匹配）
4. emotion.type 必须是 8 种情绪之一
5. intensity: 0-10 整数
6. ttsSpeed: 0.5-2.0 范围
7. climax 可选（无明显高潮时不填）
8. 对话必须填写 speaker 字段
`,
});

// ==================== 主函数 ====================

/**
 * 文本理解层：元素提取 + 文案分句 + 情绪分析（1 次 LLM 调用）
 *
 * @param novelContent - 小说原文
 * @param characterLibrary - 已有角色库（可选）
 * @param environmentLibrary - 已有环境库（可选）
 * @returns 文本理解层输出（EntityLayer + ScriptLayer）
 */
export async function textUnderstanding(
  novelContent: string,
  characterLibrary?: string,
  environmentLibrary?: string
): Promise<TextUnderstandingOutput> {
  const fs = require('fs');
  const path = require('path');
  const logFile = path.join(process.cwd(), 'parse-text-understanding.log');
  const ts = new Date().toISOString();

  fs.appendFileSync(logFile, `[${ts}] [textUnderstanding] Starting...\n`);

  try {
    const promptValue = await TEXT_UNDERSTANDING_PROMPT.format({
      novelContent,
      characterLibrary: characterLibrary || '暂无已有角色',
      environmentLibrary: environmentLibrary || '暂无已有环境',
    });

    const promptString = typeof promptValue === 'string' ? promptValue : JSON.stringify(promptValue);

    fs.appendFileSync(logFile, `[${ts}] [textUnderstanding] Prompt length: ${promptString.length}\n`);

    const validated = await callDashScopeWithRetry<TextUnderstandingOutput>({
      promptString,
      schema: TextUnderstandingOutputSchema,
      logFile,
      maxRetries: 2,
    });

    fs.appendFileSync(logFile, `[${ts}] [textUnderstanding] Success\n`);
    return validated;
  } catch (error) {
    fs.appendFileSync(logFile, `[${ts}] [textUnderstanding] Error: ${error instanceof Error ? error.message : String(error)}\n`);
    throw error;
  }
}

// ==================== 导出 ====================

export { TEXT_UNDERSTANDING_PROMPT };
