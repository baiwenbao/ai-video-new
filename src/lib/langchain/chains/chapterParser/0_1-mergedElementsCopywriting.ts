/**
 * Step 0+1: 合并 Agent - 元素提取 + 文案分句
 *
 * 职责：一次性 LLM 调用完成两个任务
 * - 任务 1：从小说原文中提取角色和环境
 * - 任务 2：将小说改编为动态漫分镜文案
 *
 * 输入：小说原文、已有角色库、已有环境库
 * 输出：{ elements: { characters, environments }, copywriting: { copywriting, lines } }
 *
 * @packageDocumentation
 */

import { PromptTemplate } from '@langchain/core/prompts';
import { RunnableSequence } from '@langchain/core/runnables';
import { z } from 'zod';
import { getLLM } from '@/lib/langchain/config';

// ==================== Schema 定义 ====================

/**
 * 角色视觉特征
 */
const VisualTraitsSchema = z.object({
  appearance: z.string().describe('外貌描述'),
  ageApparent: z.string().describe('显化年龄'),
  distinctiveFeatures: z.array(z.string()).describe('显著特征'),
  temperament: z.string().describe('气质'),
});

/**
 * 角色信息
 */
const CharacterSchema = z.object({
  name: z.string().describe('角色名称'),
  description: z.string().describe('角色描述'),
  traits: z.array(z.string()).optional().describe('性格特点'),
  role: z.enum(['protagonist', 'supporting', 'minor', 'antagonist']).optional().describe('角色类型'),
  visualTraits: VisualTraitsSchema.optional().describe('视觉特征'),
  basePrompt: z.string().min(50).describe('生图提示词（最少 50 字）'),
});

/**
 * 环境信息
 */
const EnvironmentSchema = z.object({
  name: z.string().describe('环境名称'),
  description: z.string().describe('环境描述'),
  environmentPrompt: z.string().min(50).describe('场景概念图提示词（最少 50 字）'),
});

/**
 * 元素提取结果
 */
const ElementsExtractionSchema = z.object({
  characters: z.array(CharacterSchema).describe('角色列表'),
  environments: z.array(EnvironmentSchema).describe('环境列表'),
});

/**
 * 文案分句结果
 */
const CopywritingSchema = z.object({
  copywriting: z.string().describe('整理后的文案（保持原文）'),
  lines: z.array(z.string()).describe('逐行文案数组'),
});

/**
 * 合并 Agent 输出 Schema
 */
const MergedAgentOutputSchema = z.object({
  elements: ElementsExtractionSchema,
  copywriting: CopywritingSchema,
});

export type Character = z.infer<typeof CharacterSchema>;
export type Environment = z.infer<typeof EnvironmentSchema>;
export type VisualTraits = z.infer<typeof VisualTraitsSchema>;
export type ElementsExtraction = z.infer<typeof ElementsExtractionSchema>;
export type CopywritingResult = z.infer<typeof CopywritingSchema>;
export type MergedAgentOutput = z.infer<typeof MergedAgentOutputSchema>;

// ==================== Prompt 模板 ====================

const MERGED_PROMPT = new PromptTemplate({
  inputVariables: ['novelContent', 'characterLibrary', 'environmentLibrary'],
  template: `你是专业的动态漫内容分析师。请完成以下两个任务。

## 小说原文
{novelContent}

## 已有角色库（不需要重复提取）
{characterLibrary}

## 已有环境库（不需要重复提取）
{environmentLibrary}

---

## 任务 1：元素提取

从小说中提取角色和环境信息。

### 角色提取规则
- ✅ 提取："顾玄"、"林雪"、"青云宗宗主"（有名称/身份）
- ❌ 不提取："弟子们"、"众人"、"人群"（群体）
- 新角色需要生成 visualTraits 和 basePrompt

#### visualTraits 必须包含：
- appearance: 外貌描述（如"面容严肃，留有胡须，眼神锐利如鹰"）
- ageApparent: 显化年龄（如"中年"、"青年"、"老年"）
- distinctiveFeatures: 显著特征数组（如["长老服饰", "手持验灵玉璧"]）
- temperament: 气质（如"威严、沉稳"）

#### basePrompt 生成规则（重要 - 用于角色基准图）
basePrompt 是角色设计三视图的核心提示词，用于生成从左到右排列的正面、侧面、背面三个全身站姿。

**格式模板**：
【角色设计三视图，纯白色背景，从左到右恰好三个全身站姿：正面、侧面、背面。
{{角色背景：作品/时代/身份，如"大明王朝 1566 中的嘉靖帝，修道皇帝"}}。
{{性别}}，{{年龄段}}，{{身高体型}}，{{发型发色}}，{{五官特征}}。
{{服装款式}}，{{服装颜色}}，{{鞋子}}，{{配饰/道具}}。
{{风格}}，清晰线条，无文字，无多余人物。】

**必填要素**（缺一不可）：
1. **三视图声明**：必须包含"角色设计三视图，纯白色背景，从左到右恰好三个全身站姿：正面、侧面、背面"
2. **角色背景**：作品/时代背景 + 身份定位
3. **基本信息**：性别、年龄段、身高体型
4. **外貌特征**：发型发色、五官特征
5. **服装细节**：款式、颜色、鞋子
6. **配饰道具**：标志性配饰或手持道具
7. **风格要求**：清晰线条，无文字，无多余人物

✅ 正确示例：
【角色设计三视图，纯白色背景，从左到右恰好三个全身站姿：正面、侧面、背面。
青云宗中的顾德海，顾家验灵长老，修道界资深前辈。
男性，中年，身材高大挺拔。
黑色长发束成发髻，鬓角微白，面容严肃，方脸阔口，鼻梁高挺，眼神锐利如鹰。
深紫色长老道袍，衣襟绣有云纹，袖口镶金边，黑色布鞋。
手持验灵玉璧，腰间挂青色玉佩。
清晰线条，无文字，无多余人物。】

❌ 错误示例（缺少三视图声明）：
"顾家验灵长老，中年男性，身材高大挺拔。面容严肃，方脸阔口，留有胡须，眼神锐利如鹰。身着深紫色长老道袍，衣襟绣有云纹。手持验灵玉璧，腰间挂青色玉佩。"

### 环境提取规则
- ✅ 提取："顾家祠堂"、"青云宗大殿"（具体场所）
- ❌ 不提取："街道"、"房间"（过于笼统）
- 环境描述只包含静态元素：建筑、色彩、光影、氛围

#### environmentPrompt 生成规则（重要 - 用于场景概念图）
environmentPrompt 是场景概念设计的核心提示词，用于生成无人物、无文字的场景概念图。

**格式模板**：
【场景概念设计，{{场景背景：作品/时代，如"大明王朝 1566 中的嘉靖帝修道皇宫西苑"}}。
{{场景类型：室内/室外/幻想}}，{{具体空间：如"道观式殿阁""书房""朝堂"}}。
{{建筑/环境要素}}，{{地面/墙面材质}}，{{陈设/道具}}。
{{光源：方向 + 类型}}，{{色温：暖/冷/中性}}，{{时间段：如"深夜烛光""黄昏"}}。
{{风格}}，无人物，无文字。】

**必填要素**（缺一不可）：
1. **场景声明**：必须包含"场景概念设计"
2. **场景背景**：作品/时代背景定位
3. **空间类型**：室内/室外/幻想 + 具体空间名称
4. **建筑/环境要素**：主要视觉元素（如"青砖灰瓦""朱红廊柱"）
5. **材质细节**：地面、墙面、陈设材质
6. **光影设定**：光源方向 + 类型、色温、时间段
7. **风格要求**：无人物，无文字

✅ 正确示例：
【场景概念设计，大明王朝 1566 中的嘉靖修道皇宫西苑。
室内，道观式殿阁。
青砖灰瓦，朱红廊柱，地面铺设灰色条石，墙面绘有道教八卦图案。
香案上摆放铜香炉，两侧悬挂长明灯，烛火摇曳。
光源：香案烛光（暖黄）+ 窗外月光（冷蓝），冷暖对比，深夜。
清晰线条，无人物，无文字。】

❌ 错误示例（包含人物）：
"顾家祠堂，古风建筑，一位长老站在祠堂中央。"  // 场景图中不应有人物

---

## 任务 2：文案分句

将小说改编为动态漫分镜文案。

### 分句规则

**基础规则**：
- 按句号、问号、感叹号分镜
- 每句对应一个镜头
- 超长句必须拆分（按语义断点）
- 语义连贯的超短句（≤5 字）可合并

**语义连贯性检测**：
- ✅ 合并："她背对着他，慢条斯理地梳着头发"（同一主语，连续动作）
- ✅ 合并："林风心头一紧，握紧了匕首"（因果关系）
- ❌ 不合并："林风推开门。房间里坐着一个女人。"（场景转换）

**场景转换检测**（强制分镜）：
- 检测时间/地点变化词："突然"、"此时"、"转眼间"、"来到"、"进入"
- 检测到场景转换时，必须分镜

**隐式主语补全**（重要）：
- 若拆分后的短句或对话中省略了主语（如"说：你是谁"、"转身就跑"），必须在句子开头**显式补全角色名**。
- 这保证了即使孤立存在的单句也能明确动作的发起者（如"林风问：你是谁？"、"顾玄转身就跑"）。

**保留内容**：
- ✅ 保留心理描写（如\"他心知肚明\"、\"心头一紧\"）→ 作为角色内心配音/旁白素材
- ✅ 保留环境描写（如\"祠堂内香烟缭绕\"、\"烛光摇曳\"）→ 作为画面视觉素材
- ✅ 保留动作描写（如\"他握紧拳头\"）→ 作为分镜动态素材

**删除内容**：
- ❌ 删除纯修辞句（如比喻、排比、议论，例：\"如同晴天霹雳\"、\"仿佛时间静止了\"）
- ❌ 删除与情节推进无关的冗长铺陈和背景设定

### 对话处理
- 保留关键对话（推动情节/展现性格）
- 格式保持："角色名：对话内容" 或 "XX 道：..."
- 长对话拆分为"说话人特写" + "听话人反应"
- 删除无关紧要的寒暄对话

### 节奏控制
- 动作戏：快速切换（多短句）
- 情绪戏：适当留白（少而精）

---

## 输出格式（严格遵守 JSON Schema）

返回 JSON：
{{
  "elements": {{
    "characters": [{{
      "name": "顾德海",
      "description": "顾家验灵长老，负责检测家族子弟的修炼资质",
      "traits": ["严肃", "公正"],
      "role": "supporting",
      "visualTraits": {{
        "appearance": "面容严肃，留有胡须，眼神锐利如鹰",
        "ageApparent": "中年",
        "distinctiveFeatures": ["长老服饰", "手持验灵玉璧"],
        "temperament": "威严、沉稳"
      }},
      "basePrompt": "角色设计三视图，纯白色背景，从左到右恰好三个全身站姿：正面、侧面、背面。\n青云宗中的顾德海，顾家验灵长老，修道界资深前辈。\n男性，中年，身材高大挺拔。\n黑色长发束成发髻，鬓角微白，面容严肃，方脸阔口，鼻梁高挺，眼神锐利如鹰。\n深紫色长老道袍，衣襟绣有云纹，袖口镶金边，黑色布鞋。\n手持验灵玉璧，腰间挂青色玉佩。\n清晰线条，无文字，无多余人物。"
    }}],
    "environments": [{{
      "name": "顾家祠堂",
      "description": "古风祠堂内部，青砖灰瓦，香烟缭绕，光线从高窗透入形成光束，供奉着祖先牌位，庄严肃穆",
      "environmentPrompt": "场景概念设计，青云宗中的顾家祠堂。\\n室内，古风祠堂殿阁。\\n青砖灰瓦，朱红廊柱，地面铺设灰色条石，墙面斑驳有岁月痕迹。\\n香案上摆放祖先牌位和铜香炉，两侧悬挂长明灯，烛火摇曳，香烟缭绕。\\n光源来自香案烛光和高窗自然光，暖冷对比，黄昏时分。\\n清晰线条，无人物，无文字。"
    }}]
  }},
  "copywriting": {{
    "copywriting": "林风推开门。\\n发现房间里坐着一个红裙女人。\\n她背对着他梳头。\\n林风问：你是谁？",
    "lines": ["林风推开门。", "发现房间里坐着一个红裙女人。", "她背对着他梳头。", "林风问：你是谁？"]
  }}
}}

## 注意事项
1. 必须返回完整的 JSON，包含 elements 和 copywriting 两个顶级字段
2. characters 和 environments 可以为空数组（如果没有新角色/环境）
3. lines 数组不能为空，至少包含 1 句文案
4. 严格按照 JSON Schema 格式输出`,
});

// ==================== 工具函数 ====================

/**
 * 从 LLM 响应中提取 JSON
 */
function extractJsonFromResponse(content: string): any {
  const jsonMatch = content.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    throw new Error(`合并 Agent 调用失败，未找到 JSON: ${content.substring(0, 200)}...`);
  }
  return JSON.parse(jsonMatch[0]);
}

// ==================== Chain 创建 ====================

export function createMergedElementsCopywritingChain() {
  const fs = require('fs');
  const path = require('path');
  const logFile = path.join(process.cwd(), 'parse-chain.log');
  const ts = new Date().toISOString();

  fs.appendFileSync(logFile, `[${ts}] [createMergedElementsCopywritingChain] Creating chain...\n`);

  const chain = RunnableSequence.from([
    {
      novelContent: (input: {
        novelContent: string;
        characterLibrary?: string;
        environmentLibrary?: string;
      }) => input.novelContent,
      characterLibrary: (input: {
        novelContent: string;
        characterLibrary?: string;
        environmentLibrary?: string;
      }) => input.characterLibrary || '暂无已有角色',
      environmentLibrary: (input: {
        novelContent: string;
        characterLibrary?: string;
        environmentLibrary?: string;
      }) => input.environmentLibrary || '暂无已有环境',
    },
    MERGED_PROMPT,
    getLLM(),
    (output: { content: string } | string) => {
      const content = typeof output === 'string' ? output : output.content;

      fs.appendFileSync(logFile, `[${ts}] [chain] Received LLM response, length: ${content.length}\n`);

      // 提取 JSON
      const json = extractJsonFromResponse(content);

      fs.appendFileSync(logFile, `[${ts}] [chain] JSON extracted successfully\n`);

      // 验证 Schema
      const validated = MergedAgentOutputSchema.parse(json);

      fs.appendFileSync(logFile, `[${ts}] [chain] Schema validated\n`);

      return validated;
    },
  ]);

  fs.appendFileSync(logFile, `[${ts}] [createMergedElementsCopywritingChain] Chain created\n`);

  return chain;
}

import { callDashScopeWithRetry } from './utils';

/**
 * 合并 Agent：元素提取 + 文案分句（1 次 LLM 调用）
 *
 * @param novelContent - 小说原文
 * @param characterLibrary - 已有角色库（可选）
 * @param environmentLibrary - 已有环境库（可选）
 * @returns 包含元素提取和文案分句的结果
 */
export async function mergedElementsCopywriting(
  novelContent: string,
  characterLibrary?: string,
  environmentLibrary?: string
): Promise<MergedAgentOutput> {
  const fs = require('fs');
  const path = require('path');
  const logFile = path.join(process.cwd(), 'parse-merged.log');
  const ts = new Date().toISOString();

  fs.appendFileSync(logFile, `[${ts}] [mergedElementsCopywriting] Starting...\n`);

  try {
    const promptValue = await MERGED_PROMPT.format({
      novelContent,
      characterLibrary: characterLibrary || '暂无已有角色',
      environmentLibrary: environmentLibrary || '暂无已有环境',
    });

    const promptString = typeof promptValue === 'string' ? promptValue : JSON.stringify(promptValue);

    fs.appendFileSync(logFile, `[${ts}] [mergedElementsCopywriting] Prompt length: ${promptString.length}\n`);

    // 使用带有自我纠错的重试调用
    const validated = await callDashScopeWithRetry<MergedAgentOutput>({
      promptString,
      schema: MergedAgentOutputSchema,
      logFile,
      maxRetries: 2
    });

    fs.appendFileSync(logFile, `[${ts}] [mergedElementsCopywriting] Success\n`);
    return validated;
  } catch (error) {
    fs.appendFileSync(logFile, `[${ts}] [mergedElementsCopywriting] Error: ${error instanceof Error ? error.message : String(error)}\n`);
    throw error;
  }
}

