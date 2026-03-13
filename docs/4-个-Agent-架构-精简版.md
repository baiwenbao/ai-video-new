# 4 个 Agent 分工架构（精简版）

## ✅ 最终架构

```
小说原文 
  ↓
Agent 0（元素提取）：提取角色 + 环境
  ↓
Agent 1（文案）：小说 → 第一人称精简故事
  ↓
Agent 2（导演）：故事 → 分镜 + 关键帧 + 时长
  ↓
Agent 3（画面）：分镜 → AI 绘画提示词
```

---

## 📁 文件结构

```
src/lib/langchain/chains/chapterParser/
├── step0-elementsExtraction.ts   ← Agent 0: 元素提取
├── step1-copywriting.ts          ← Agent 1: 文案改编
├── step2-director.ts             ← Agent 2: 导演分镜
├── step3-imagePrompt.ts          ← Agent 3: 绘画提示词
├── orchestrator.ts               ← 编排器（整合 4 个 Agent）
├── chain.ts                      ← 统一导出
├── index.ts                      ← 公开接口
├── types.ts                      ← 基础类型
└── prompt.ts                     ← 质量等级配置
```

**已移除**:
- ~~step4-editInstruction.ts~~ → 备份为 `.bak`，功能冗余

---

## 🎯 每个 Agent 的职责

### Agent 0: 元素提取
**输入**: 小说原文、已有角色库、已有环境库  
**输出**: `{ characters[], environments[] }`  
**职责**: 提取角色和环境，建立基础数据库

---

### Agent 1: 文案改编
**输入**: 小说原文、角色列表、环境列表  
**输出**: `{ copywriting: string, lines: string[] }`  
**职责**: 转换为第一人称短句文案

---

### Agent 2: 导演分镜
**输入**: 文案、艺术风格  
**输出**: `{ scenes: [...] }`  
**职责**: 一句台词 = 一个分镜，设计景别、运镜、时长

**分镜数据结构**:
```typescript
{
  sceneNumber: number;
  sceneType: 'narration' | 'dialogue';
  line: string;              // 台词（旁白/对话）
  visual: {
    pov: 'first_person' | 'third_person';
    shotType: ShotType;
    description: string;
    lighting: string;
  };
  motion: MotionType;        // 运镜类型
  duration: number;          // 时长（1.0-3.0 秒）
}
```

---

### Agent 3: 绘画提示词
**输入**: 导演分镜、艺术风格、角色库  
**输出**: `{ prompts: [...] }`  
**职责**: 使用角色视觉特征生成 AI 绘画提示词

---

## 📊 输出数据已足够

| 数据 | 来源 | 用途 |
|------|------|------|
| 角色库 | Agent 0 | 角色一致性、后续生成 |
| 环境库 | Agent 0 | 场景一致性、后续生成 |
| 文案 | Agent 1 | TTS 配音 |
| 分镜脚本 | Agent 2 | 图片/视频生成 |
| 绘画提示词 | Agent 3 | AI 出图 |

**时长、运镜、台词已在 Agent 2 中生成**，无需额外的剪辑 Agent。

---

## 🧪 使用示例

### 完整流程

```typescript
import { parseChapterSteps } from './src/lib/langchain/chains/chapterParser';

const result = await parseChapterSteps({
  novelContent: novelText,
  characterLibrary: '角色 1: 描述',
  environmentLibrary: '环境 1: 描述',
  artStyle: '国漫风',
});

// Agent 0: 元素提取
console.log('角色:', result.step0_elements.characters);
console.log('环境:', result.step0_elements.environments);

// Agent 1: 文案
console.log('文案:', result.step1_copywriting.lines);

// Agent 2: 分镜（含时长、运镜）
console.log('分镜:', result.step2_director.scenes);
// 每个分镜已包含：duration, motion, line

// Agent 3: 绘画提示词
console.log('提示词:', result.step3_imagePrompts.prompts);
```

### 兼容原有 API

```typescript
import { parseChapter } from './src/lib/langchain/chains/chapterParser';

const parsed = await parseChapter({
  novelContent: novelText,
  artStyle: '国漫风',
});

// 返回 ParsedChapter 格式
console.log(parsed.scenes);
console.log(parsed.characters);
console.log(parsed.environments);
```

---

## 🧪 测试

运行测试脚本：

```bash
npx ts-node test-4-agents-flow.ts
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
  ...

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
```

---

## ✅ 为什么移除 Agent 4？

### Agent 4 的职责
- 将导演分镜转换为剪辑指令
- 生成图片文件名、时长、运镜动画、配音文本、音效建议

### 问题
1. **数据重复**: Agent 2 已生成 `duration`、`motion`、`line`
2. **简单转换**: Agent 4 只是格式转换，无新增价值
3. **音效后置**: 音效可在后续音频处理环节添加

### 结论
**Agent 4 功能冗余，可以移除**

---

## 📋 修改清单

### 移除文件
- ~~step4-editInstruction.ts~~ → 备份为 `.bak`

### 修改文件
- ✅ `orchestrator.ts` - 移除 step4
- ✅ `chain.ts` - 移除 Agent 4 导出
- ✅ `index.ts` - 移除 Agent 4 导出
- ✅ `test-4-agents-flow.ts` - 更新测试

---

## 🎯 核心优势

1. **精简高效**: 4 个 Agent，职责明确
2. **数据完整**: 分镜已包含时长、运镜、台词
3. **避免冗余**: 移除重复的数据转换
4. **易于扩展**: 后续可按需添加音效处理

---

**架构精简完成！** 🎉
