> **版本**: 1.1.0  
> **最后更新**: 2026-03-02
> **技术栈**: LangChain.js 1.2.24 + LangGraph 1.1.4

---

## 📋 目录

- [1. 技术栈概述](#1-技术栈概述)
- [2. LangChain 基础](#2-langchain-基础)
- [3. LangGraph 状态图](#3-langgraph-状态图)
- [4. 提示词工程](#4-提示词工程)
- [5. 实际实现模式](#5-实际实现模式)
- [6. 最佳实践](#6-最佳实践)
- [7. 常见错误](#7-常见错误)

---

## 1. 技术栈概述 (实际架构)

> **版本**: 1.0.0
> **最后更新**: 2026-03-02
> **技术栈**: LangChain.js 1.2.24 + LangGraph 1.1.4

---

## 📋 目录

- [1. 技术栈概述](#1-技术栈概述)
- [2. LangChain 基础](#2-langchain-基础)
- [3. LangGraph 状态图](#3-langgraph-状态图)
- [4. 提示词工程](#4-提示词工程)
- [5. 实际实现模式](#5-实际实现模式)
- [6. 最佳实践](#6-最佳实践)
- [7. 常见错误](#7-常见错误)

---

## 1. 技术栈概述

### 1.1 版本信息

| 依赖 | 版本 | 用途 |
|------|------|------|
| @langchain/core | ^0.x | LangChain 核心库 |
| @langchain/openai | ^0.x | OpenAI 集成 |
| @langchain/anthropic | ^0.x | Claude 集成 |
| @langchain/langgraph | ^1.1.4 | 状态图框架 |
| volcengine-sdk | - | 火山引擎 SDK |

### 1.2 项目实际架构

```
src/lib/
├── langchain/              # [待重构] LangChain 配置
│   ├── config.ts
│   ├── chains/
│   ├── agents/
│   └── tools/
│
├── services/               # 实际业务逻辑
│   └── chapterProcessor/   # 章节处理器（实现 LLM 调用）
│       ├── chapterParser.ts      # 章节解析
│       ├── characterGenerator.ts # 角色生成
│       ├── environmentGenerator.ts # 环境生成
│       ├── videoPromptGenerator.ts # 提示词生成
│       └── ...
│
└── volcengine/             # 火山引擎 API
    ├── client.ts
    ├── prompts/
    │   ├── image.ts
    │   ├── videoPrompt.ts
    │   └── structuredImagePrompt.ts
    └── ...
```

**重要**: 本项目主要使用 **火山引擎 API** 直接调用，而非 LangChain 抽象层。

---

## 2. LangChain 基础

### 2.1 基本配置

```typescript
// src/lib/langchain/config.ts
import { ChatOpenAI } from '@langchain/openai';
import { ChatAnthropic } from '@langchain/anthropic';

// OpenAI 配置
export const gpt4 = new ChatOpenAI({
  model: 'gpt-4-turbo-preview',
  temperature: 0.7,
  maxTokens: 4096,
  apiKey: process.env.OPENAI_API_KEY,
});

// Anthropic 配置
export const claude3 = new ChatAnthropic({
  model: 'claude-3-opus-20240229',
  temperature: 0.7,
  maxTokens: 4096,
  apiKey: process.env.ANTHROPIC_API_KEY,
});

// 火山方舟配置（自定义）
export const arkClient = new VolcengineArkClient({
  apiKey: process.env.ARK_API_KEY,
  modelId: process.env.ARK_MODEL_ID,
});
```

### 2.2 LCEL (LangChain Expression Language)

```typescript
// 使用 LCEL 管道
import { ChatOpenAI } from '@langchain/openai';
import { PromptTemplate } from '@langchain/core/prompts';
import { StringOutputParser } from '@langchain/core/output_parsers';

const prompt = PromptTemplate.fromTemplate(
  '分析以下文本：\n\n{input}\n\n分析结果：'
);

const model = new ChatOpenAI({ model: 'gpt-4' });
const outputParser = new StringOutputParser();

// 构建链
const chain = prompt.pipe(model).pipe(outputParser);

// 调用
const result = await chain.invoke({ input: '文本内容' });
```

---

## 3. LangGraph 状态图

### 3.1 状态机概念

LangGraph 使用状态图来管理 Agent 的状态流转：

```typescript
import { StateGraph, END } from '@langchain/langgraph';
import { Annotation } from '@langchain/langgraph';

// 定义状态
const GraphState = Annotation.Root({
  input: Annotation<string>,
  output: Annotation<string>,
  steps: Annotation<string[]>({ reducer: (_, next) => next, default: () => [] }),
});

// 定义节点
async function processNode(state: typeof GraphState.State) {
  console.log('处理中...', state.input);
  return { output: '处理完成' };
}

async function validateNode(state: typeof GraphState.State) {
  console.log('验证中...', state.output);
  return { steps: ['验证完成'] };
}

// 构建状态图
const workflow = new StateGraph(GraphState)
  .addNode('process', processNode)
  .addNode('validate', validateNode)
  .addEdge('process', 'validate')
  .addEdge('validate', END)
  .setEntryPoint('process');

const app = workflow.compile();

// 执行
const finalState = await app.invoke({ input: '测试数据' });
```

### 3.2 条件边

```typescript
import { StateGraph, END } from '@langchain/langgraph';
import { Annotation } from '@langchain/langgraph';

const GraphState = Annotation.Root({
  count: Annotation<number>,
  status: Annotation<string>,
});

async function increment(state: typeof GraphState.State) {
  return { count: state.count + 1 };
}

function shouldContinue(state: typeof GraphState.State): string {
  if (state.count >= 5) {
    return 'end';
  }
  return 'continue';
}

const workflow = new StateGraph(GraphState)
  .addNode('increment', increment)
  .addConditionalEdges(
    'increment',
    shouldContinue,
    {
      continue: 'increment',
      end: END,
    }
  );
```

---

## 4. 提示词工程

### 4.1 结构化提示词

```typescript
// src/lib/volcengine/prompts/image.ts
import { PromptTemplate } from '@langchain/core/prompts';

// 场景图片生成提示词模板
export const SCENE_IMAGE_PROMPT = PromptTemplate.fromTemplate(`
你是一位专业的漫解说场景描述专家。根据以下信息，生成精美的场景图片描述。

【场景信息】
- 场景旁白：{narration}
- 场景氛围：{mood}
- 镜头类型：{motionType}

【角色信息】
{characters}

【环境信息】
- 环境：{environment}
- 光照：{lighting}
- 色调：{colorPalette}

【艺术风格】
{artStyle}

【要求】
1. 描述要详细具体，包含构图、光影、色彩
2. 突出人物表情和姿态（如有人物）
3. 保持场景氛围一致
4. 控制在 100-200 字

【输出格式】
直接输出场景描述，不要包含任何解释或标签。

场景描述：
`);

// 角色图片生成提示词模板
export const CHARACTER_IMAGE_PROMPT = PromptTemplate.fromTemplate(`
你是一位专业的角色设计专家。根据以下信息，生成精美的角色形象描述。

【角色信息】
- 姓名：{name}
- 性别：{gender}
- 年龄：{age}
- 服装：{outfit}
- 表情：{expression}
- 姿态：{pose}

【视觉特征】
{visualTraits}

【艺术风格】
{artStyle}

【要求】
1. 重点突出外貌特征和标志性特点
2. 表情和姿态要符合角色性格
3. 保持同系列角色风格统一
4. 控制在 100-150 字

【输出格式】
角色形象描述：
`);
```

### 4.2 提示词模板化

```typescript
// 使用变量替换
const prompt = await SCENE_IMAGE_PROMPT.format({
  narration: '清晨，阳光洒在青云宗的广场上。',
  mood: '宁静、祥和',
  motionType: 'slow_pan',
  characters: '顾玄：黑色长发，眼神坚毅，身穿青云宗弟子服',
  environment: '青云宗广场',
  lighting: '晨光',
  colorPalette: '青白色调',
  artStyle: '日系动漫，高清细节，明亮色彩',
});

console.log(prompt);
```

---

## 5. 实际实现模式

### 5.1 章节解析（实际实现）

```typescript
// src/lib/services/chapterProcessor/chapterParser.ts
import { VolcengineArkClient } from '@/lib/volcengine/client';
import type { ParsedChapter } from './types';

/**
 * 解析章节内容
 *
 * 实际使用火山引擎 ARK API，而非 LangChain
 */
export async function parseChapter(
  projectId: string,
  chapterContent: string
): Promise<ParsedChapter> {
  const client = new VolcengineArkClient({
    apiKey: process.env.ARK_API_KEY!,
    modelId: process.env.ARK_MODEL_ID!,
  });

  // 构建系统提示词
  const systemPrompt = `你是一位专业的漫解说章节解析专家。
你的任务是将小说章节内容解析为漫解说格式的分镜数据。

【解析要求】
1. 将章节拆分为 5-10 个关键场景
2. 提取所有出场角色，并生成统一的视觉特征描述
3. 识别所有场景环境，并生成详细的环境描述（不包含人物）
4. 为每个场景生成视觉描述和镜头类型

【输出格式】
返回 JSON 格式的解析结果。`;

  const userPrompt = `请解析以下章节内容：

${chapterContent}

请返回 JSON 格式的解析结果。`;

  // 调用 ARK API
  const response = await client.chat.completions.create({
    model: process.env.ARK_MODEL_ID!,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
    temperature: 0.7,
    max_tokens: 4096,
  });

  // 解析响应
  const result = JSON.parse(response.choices[0].message.content);

  return result;
}
```

### 5.2 角色生成（实际实现）

```typescript
// src/lib/services/chapterProcessor/characterGenerator.ts
import { generateImage } from '@/lib/volcengine/image';
import type { CharacterProfile } from '@/types';

/**
 * 生成角色参考图
 */
export async function generateCharacterReference(
  character: CharacterProfile,
  artStyle: ArtStyle
): Promise<string> {
  // 构建生图提示词
  const prompt = buildCharacterPrompt(character, artStyle);

  // 调用火山引擎 Seedream 4.0
  const imageUrl = await generateImage({
    model: 'doubao-seedream-4-0-250828',
    prompt,
    size: '2K',
    num_inference_steps: 30,
  });

  return imageUrl;
}

function buildCharacterPrompt(
  character: CharacterProfile,
  artStyle: ArtStyle
): string {
  const parts = [
    character.name,
    character.visual.traits.appearance,
    character.visual.traits.distinctiveFeatures.join('、'),
    character.visual.traits.temperament,
    `${artStyle.name}风格`,
    ...artStyle.modifiers,
  ];

  return parts.join('，');
}
```

### 5.3 视频生成（实际实现）

```typescript
// src/lib/volcengine/video.ts
import axios from 'axios';
import type { VolcengineConfig } from './client';

/**
 * 使用火山引擎 Seedance 1.0 生成视频
 */
export async function generateVideo(
  imageUrl: string,
  motionType: string,
  config: VolcengineConfig
): Promise<string> {
  const response = await axios.post(
    `${config.endpoint}/video/generate`,
    {
      model: 'doubao-seedance-1-0-pro',
      image_url: imageUrl,
      motion_bucket_id: getMotionBucketId(motionType),
      num_frames: 60,  // 2秒 @ 30fps
    },
    {
      headers: {
        'Authorization': `Bearer ${config.apiKey}`,
      },
    }
  );

  return response.data.video_url;
}

function getMotionBucketId(motionType: string): number {
  const map: Record<string, number> = {
    static: 0,
    zoom_in: 251,
    zoom_out: 252,
    pan_left: 253,
    pan_right: 254,
    dynamic: 255,
  };
  return map[motionType] ?? 0;
}
```

---

## 6. 最佳实践

### 6.1 提示词管理

```typescript
// ✅ 推荐：使用模块化提示词
// src/lib/volcengine/prompts/index.ts
export * from './image';
export * from './videoPrompt';
export * from './structuredImagePrompt';

// 在代码中导入使用
import { SCENE_IMAGE_PROMPT } from '@/lib/volcengine/prompts';
```

### 6.2 错误处理

```typescript
// ✅ LLM 调用错误处理
async function callLLM(prompt: string): Promise<string> {
  try {
    const response = await client.chat.completions.create({
      messages: [{ role: 'user', content: prompt }],
    });

    return response.choices[0].message.content;
  } catch (error) {
    if (error.name === 'RateLimitError') {
      console.error('API 调用次数超限，等待重试...');
      await sleep(1000);
      return callLLM(prompt);
    }
    throw new AppError('LLM 调用失败', 500);
  }
}
```

### 6.3 Token 管理

```typescript
// Token 限制配置
// src/lib/constants/token-limits.ts
export const TOKEN_LIMITS = {
  GPT4: 8192,
  CLAUDE3: 200000,
  ARK: 4096,
} as const;

// 计算使用量
export function calculateTokenUsage(input: string, output: string) {
  return {
    input: estimateTokens(input),
    output: estimateTokens(output),
    total: estimateTokens(input + output),
  };
}
```

---

## 7. 常见错误

### 7.1 API 调用失败

```typescript
// ❌ 错误：没有重试机制
const response = await client.chat.completions.create(...);

// ✅ 正确：使用重试
export async function callWithRetry<T>(
  fn: () => Promise<T>,
  maxRetries = 3,
  delay = 1000
): Promise<T> {
  for (let i = 0; i < maxRetries; i++) {
    try {
      return await fn();
    } catch (error) {
      if (i === maxRetries - 1) {
        throw error;
      }
      console.log(`重试 ${i + 1}/${maxRetries}...`);
      await sleep(delay * (i + 1));
    }
  }
  throw new Error('重试次数耗尽');
}
```

### 7.2 JSON 解析错误

```typescript
// ❌ 错误：直接 parse，可能失败
const result = JSON.parse(response);

// ✅ 正确：添加容错
function safeJSONParse<T>(str: string): T | null {
  try {
    return JSON.parse(str);
  } catch (error) {
    console.error('JSON 解析失败:', str);
    return null;
  }
}

// ✅ 最佳：使用 LLM 强制 JSON 格式
const systemPrompt = `你必须返回有效的 JSON 格式。
不要包含任何解释或注释。
返回格式：
{
  "title": "章节标题",
  "scenes": [...]
}`;
```

### 7.3 提示词泄露

```typescript
// ❌ 错误：将用户输入直接传给 LLM
const response = await llm.invoke(userInput);

// ✅ 正确：清理和验证输入
function sanitizeInput(input: string): string {
  // 移除潜在的攻击字符串
  return input
    .replace(/<script>/gi, '')
    .replace(/javascript:/gi, '')
    .slice(0, 4000);  // 限制长度
}
```

---

## 📝 项目实际使用总结

本项目**主要使用火山引擎 API 直接调用**，而非 LangChain 抽象层：

| 服务 | 使用方式 | 说明 |
|------|---------|------|
| 文案解析 | 火山方舟 ARK API | 直接调用，自定义提示词 |
| 文生图 | 火山引擎 Seedream 4.0 | 使用 volcengine/image.ts |
| 图生视频 | 火山引擎 Seedance 1.0 | 使用 volcengine/video.ts |
| 语音合成 | 火山引擎 TTS | 使用 volcengine/tts.ts |
| 提示词 | 模板化 | volcengine/prompts/ |

**LangChain 用途**:
- 理论上可以用于更复杂的 Agent 编排
- 当前项目使用简单的串行处理流程
- 未来可以引入 LangGraph 实现更智能的决策

---

## 📝 更新记录

| 版本 | 日期 | 修改内容 | 作者 |
|------|------|---------|------|
| 1.0.0 | 2026-03-02 | 初始版本 | PasAI Team |

---

**提示**: 本项目主要使用火山引擎 API，LangChain 和 LangGraph 为可选的高级特性。
