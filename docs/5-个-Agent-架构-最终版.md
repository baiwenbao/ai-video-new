# 5 个 Agent 分工架构 - 最终版

## ✅ 架构概述

```
小说原文 
  ↓
Agent 0（元素提取）：提取角色 + 环境 → 建立基础数据库
  ↓ (传递角色/环境数据)
Agent 1（文案）：小说 → 第一人称精简故事（使用元素数据）
  ↓ (传递文案)
Agent 2（导演）：故事 → 分镜 + 关键帧 + 时长
  ↓ (传递分镜 + 角色库)
Agent 3（画面）：分镜 → AI 绘画提示词（使用角色库）
  ↓ (传递分镜 + 提示词)
Agent 4（剪辑）：分镜 → 视频时间轴指令
```

---

## 📁 文件结构

```
src/lib/langchain/chains/chapterParser/
├── step0-elementsExtraction.ts   ← Agent 0: 元素提取（角色 + 环境）
├── step1-copywriting.ts          ← Agent 1: 文案改编（第一人称）
├── step2-director.ts             ← Agent 2: 导演分镜
├── step3-imagePrompt.ts          ← Agent 3: 绘画提示词
├── step4-editInstruction.ts      ← Agent 4: 剪辑指令
├── orchestrator.ts               ← 编排器（整合 5 个 Agent）
├── chain.ts                      ← 统一导出
├── index.ts                      ← 公开接口
├── types.ts                      ← 基础类型（向后兼容）
└── prompt.ts                     ← 质量等级配置
```

---

## 🎯 每个 Agent 的职责

### Agent 0: 元素提取
**文件**: `step0-elementsExtraction.ts`

**输入**:
- `novelContent`: 小说原文
- `characterLibrary`: 已有角色库（可选）
- `environmentLibrary`: 已有环境库（可选）

**输出**:
```typescript
{
  characters: Character[];  // 角色列表（含视觉特征）
  environments: Environment[];  // 环境列表
}
```

**职责**:
- 从小说中提取有名称的独立角色
- 提取具体场所环境
- 生成视觉特征和生图提示词
- 排除已有角色/环境（避免重复）

---

### Agent 1: 文案改编
**文件**: `step1-copywriting.ts`

**输入**:
- `novelContent`: 小说原文
- `existingCharacters`: 已有角色列表（用于识别说话人）
- `existingEnvironments`: 已有环境列表（用于场景参考）

**输出**:
```typescript
{
  copywriting: string;   // 完整的逐行文案
  lines: string[];       // 逐行文案数组
}
```

**职责**:
- 转换为第一人称"我"
- 短句，一句一行（不超过 20 字）
- 有钩子、有情绪、有反转
- 保留关键对话
- **不再提取角色/环境**（由 Agent 0 负责）

---

### Agent 2: 导演分镜
**文件**: `step2-director.ts`

**输入**:
- `copywriting`: 精简后的第一人称文案
- `artStyle`: 艺术风格

**输出**:
```typescript
{
  scenes: Array<{
    sceneNumber: number;
    sceneType: 'narration' | 'dialogue';
    line: string;
    visual: {
      pov: 'first_person' | 'third_person';
      shotType: ShotType;
      description: string;
      lighting: string;
    };
    motion: MotionType;
    duration: number;  // 1.0-3.0 秒
  }>
}
```

**职责**:
- 一句台词 = 一个分镜
- 设计景别、运镜、时长
- 视角匹配（旁白第一人称，对话第三人称）

---

### Agent 3: 绘画提示词
**文件**: `step3-imagePrompt.ts`

**输入**:
- `directorScript`: 导演分镜脚本
- `artStyle`: 艺术风格
- `characters`: 角色库（**来自 Agent 0**）

**输出**:
```typescript
{
  prompts: Array<{
    sceneNumber: number;
    prompt: string;         // 完整提示词
    shortPrompt: string;    // 精简版
  }>
}
```

**职责**:
- 使用角色视觉特征生成提示词
- 保持角色一致性
- 生成完整和精简两个版本

---

### Agent 4: 剪辑指令
**文件**: `step4-editInstruction.ts`

**输入**:
- `directorScript`: 导演分镜脚本
- `imagePrompts`: 绘画提示词

**输出**:
```typescript
{
  instructions: Array<{
    sceneNumber: number;
    imageFile: string;
    duration: number;
    animation: AnimationType;
    voiceover: string;
    soundEffects: string[];
    notes?: string;
  }>,
  totalDuration: number;
}
```

**职责**:
- 生成时间轴指令
- 添加音效建议
- 计算总时长

---

## 🔄 数据流

```typescript
// Orchestrator 中的数据传递
const elements = await extractElements(novelContent, charLib, envLib);
// ↓ elements (characters[], environments[])

const copywriting = await generateCopywriting(
  novelContent,
  formatCharactersForPrompt(elements.characters),  // ← 使用元素数据
  formatEnvironmentsForPrompt(elements.environments)  // ← 使用元素数据
);
// ↓ copywriting

const directorScript = await generateDirectorScript(
  copywriting.copywriting,
  artStyle
);
// ↓ directorScript

const imagePrompts = await generateImagePrompts(
  directorScript,
  artStyle,
  elements.characters  // ← 使用角色库（完整数据）
);
// ↓ imagePrompts

const editInstructions = await generateEditInstructions(
  directorScript,
  imagePrompts
);
// ↓ editInstructions
```

---

## 📊 ParserStepResult 类型

```typescript
interface ParserStepResult {
  step0_elements: {
    characters: Character[];
    environments: Environment[];
  };
  step1_copywriting: {
    copywriting: string;
    lines: string[];
  };
  step2_director: DirectorScript;
  step3_imagePrompts: ImagePromptsOutput;
  step4_editInstructions: EditInstructionsOutput;
}
```

---

## 🧪 使用示例

### 单独使用某个 Agent

```typescript
import { extractElements } from './src/lib/langchain/chains/chapterParser';

// Agent 0: 元素提取
const elements = await extractElements(novelContent, charLib, envLib);
console.log(elements.characters);  // 角色列表
console.log(elements.environments);  // 环境列表
```

```typescript
import { generateCopywriting } from './src/lib/langchain/chains/chapterParser';

// Agent 1: 文案生成
const copywriting = await generateCopywriting(
  novelContent,
  '已有角色列表',
  '已有环境列表'
);
console.log(copywriting.lines);  // ["我推开门。", ...]
```

### 完整流程

```typescript
import { parseChapterSteps } from './src/lib/langchain/chains/chapterParser';

const result = await parseChapterSteps({
  novelContent: novelText,
  characterLibrary: '角色 1: 描述\n角色 2: 描述',
  environmentLibrary: '环境 1: 描述',
  artStyle: '国漫风',
});

// Agent 0: 元素提取
console.log('角色:', result.step0_elements.characters);
console.log('环境:', result.step0_elements.environments);

// Agent 1: 文案
console.log('文案:', result.step1_copywriting.lines);

// Agent 2: 分镜
console.log('分镜数:', result.step2_director.scenes.length);

// Agent 3: 绘画提示词
console.log('提示词:', result.step3_imagePrompts.prompts);

// Agent 4: 剪辑指令
console.log('总时长:', result.step4_editInstructions.totalDuration, '秒');
```

### 兼容原有 API

```typescript
import { parseChapter } from './src/lib/langchain/chains/chapterParser';

const parsed = await parseChapter({
  novelContent: novelText,
  characterLibrary: charLib,
  environmentLibrary: envLib,
  artStyle: '国漫风',
});

// 返回 ParsedChapter 格式，与原有 API 兼容
console.log(parsed.scenes);
console.log(parsed.characters);
console.log(parsed.environments);
```

---

## 🧪 测试

运行测试脚本：

```bash
npx ts-node test-5-agents-flow.ts
```

### 测试输出示例

```
=== Agent 0: 元素提取 ===
角色：1 个
  - 林风：青云宗弟子，坚韧聪明
环境：1 个
  - 房间：空荡房间，阴冷光线

=== Agent 1: 文案生成 ===
文案行数：8 句
  1. 我推开门。
  2. 房间里本是空的。
  3. 却坐着一个红裙女人。
  4. 她背对着我。
  5. 在慢慢梳头发。
  6. 我心头一紧。
  7. 握紧了匕首。
  8. 我问：你是谁？

=== Agent 2: 导演分镜 ===
分镜总数：8 个
  [镜 1] 类型：narration
    台词："我推开门。"
    画面：first_person + closeup + 手推开木门 + 昏暗光线
    运镜：push_in
    时长：1.4 秒
...

=== Agent 3: 绘画提示词 ===
提示词总数：8 个
  [镜 1]
    完整：国漫风，第一人称视角，近景，手推开木门，昏暗房间，冷色调，高清
    精简：国漫风，第一人称近景，手推木门，昏暗冷光
...

=== Agent 4: 剪辑指令 ===
总时长：12.4 秒
  [镜 1]
    图片：scene_1.jpg
    时长：1.4 秒
    动画：push_in
    配音："我推开门。"
    音效：开门吱呀声
...
```

---

## ✅ 核心优势

1. **单一职责**: 每个 Agent 只做一件事
2. **数据复用**: 角色/环境只提取一次，后续复用
3. **避免重复**: Agent 0 提取，Agent 1 使用
4. **类型安全**: Zod 验证每一步的输入输出
5. **易于调试**: 每一步独立，可单独重试
6. **向后兼容**: 保持原有 API 不变

---

## 📋 修复的问题

| 问题 | 修复方案 |
|------|---------|
| 文件命名冲突 | 重命名为 step0-4 |
| 数据流断裂 | Orchestrator 统一传递 |
| 职责重复 | Agent 1 不再提取元素 |
| 类型冲突 | 重命名导出类型 |

---

## 🎯 与旧架构对比

| 维度 | 旧架构 | 新架构（5 个 Agent） |
|------|--------|-------------------|
| 步骤数 | 5 步 | 5 步 |
| 元素提取 | 无独立步骤 | ✅ Agent 0 专职 |
| 文案改编 | 无 | ✅ Agent 1 专职 |
| 分镜设计 | 基于情节边界 | ✅ 一句=一个分镜 |
| 角色复用 | ❌ 重复提取 | ✅ 提取一次，全程复用 |
| 数据流 | 断裂 | ✅ 统一传递 |

---

## 📝 下一步优化

1. **缓存机制**: 为每个 Agent 添加缓存
2. **批量处理**: 支持批量处理多个章节
3. **流式输出**: 实时显示进度
4. **单元测试**: 为每个 Agent 添加测试
5. **性能优化**: 减少 LLM 调用次数

---

**架构改造完成！** 🎉
