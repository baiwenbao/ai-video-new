/**
 * Step 3: 画面 Agent - 分镜→AI 绘画提示词
 *
 * 职责：将导演分镜转换为 AI 绘画关键词
 * - 画风 + 视角 + 景别 + 人物 + 场景 + 光影 + 画质
 * - 简洁、直接可用
 * - 输出中英文双版本（中文用于审核，英文用于出图）
 *
 * 核心修改：支持 shots 结构
 * - 1 个 shot = 1 个 imagePrompt
 * - 扁平化处理：遍历所有 shots 生成提示词
 *
 * 输入：导演分镜脚本（含 shots）
 * 输出：{ imagePrompts: ImagePrompt[] }
 */

import { PromptTemplate } from '@langchain/core/prompts';
import { RunnableSequence } from '@langchain/core/runnables';
import { z } from 'zod';
import { getLLM } from '@/lib/langchain/config';
import type { DirectorScript } from './2-director';

// ==================== Schema 定义 ====================

/**
 * 单个分镜的绘画提示词（统一为 shots 嵌套格式）
 */
const ImagePromptSchema = z.object({
  sceneNumber: z.number().describe('镜号'),
  shots: z.array(z.object({
    shotIndex: z.number().describe('子镜头序号'),
    prompt: z.string().describe('AI 绘画提示词（中文，用于生成图片）'),
    videoPrompt: z.string().describe('AI 视频提示词（中文，包含动态、运镜和时序变化，用于视频生成模型）'),
    shortPrompt: z.string().describe('精简版提示词（中文）'),
    motionTag: z.string().describe('动效指令（中文）'),
  })).describe('子镜头提示词列表（1 shot = 1 个绘画提示词）'),
});


/**
 * 绘画提示词列表
 */
const ImagePromptsOutputSchema = z.object({
  prompts: z.array(ImagePromptSchema).describe('绘画提示词列表'),
});

export type ImagePrompt = z.infer<typeof ImagePromptSchema>;
export type ImagePromptsOutput = z.infer<typeof ImagePromptsOutputSchema>;

// ==================== Prompt 模板 ====================

const IMAGE_PROMPT = new PromptTemplate({
  inputVariables: ['directorScript', 'artStyle', 'characters', 'sceneNumberNote'],
  template: `你是动态漫分镜转图师，将导演分镜转换为 AI 绘画关键词。

## 导演分镜
{directorScript}

## 艺术风格
{artStyle}

## 角色库（如有）
{characters}

## 核心规则

### 0. 场景空间一致性铁律（最高优先级）

**核心概念**：
- **Scene = 舞台布局**（谁在哪里、朝向哪、环境什么样）
- **Shot = 从某个视角看到的画面**

**问题**：当前每个 shot 独立描述画面，导致 shots 之间看起来不像同一个场景

**解决方案**：

#### 规则 1：继承 Scene 空间布局（强制保留角色朝向）
如果导演分镜中包含 spatialLayout 字段，**必须完整保留其核心信息**：

| 必须保留的信息 | 说明 | 示例 |
|--------------|------|------|
| ✅ 角色位置 | 角色站在哪里 | "顾玄站立中央" → "Gu Xuan standing center" |
| ✅ 角色朝向 | 角色面向哪个方向 | "面向祖先牌位" → "facing ancestral tablet" |
| ✅ 相对位置 | 角色之间的位置关系 | "顾德海站立对面" → "Gu Dehai standing opposite" |
| ✅ 环境名称 | 场景是什么地方 | "顾家祠堂内部" → "Gu Family Ancestral Hall interior" |
| ✅ 光影来源 | 光源从哪里来 | "烛光从高窗照射" → "candlelight from high window" |

**铁律**：
- ❌ **禁止** 丢失或改变角色的朝向关系（如"面向牌位"不能变成"背对牌位"）
- ❌ **禁止** 丢失或改变角色的相对位置（如"对面"不能变成"旁边"）
- ✅ **必须** 在 prompt 中显式包含 spatialLayout 的关键描述

#### 规则 2：视角前缀格式
Shot prompt 必须以视角前缀开头：

| 视角类型 | 前缀格式 | 说明 |
|---------|---------|------|
| 角色主观视角 | "[角色名]'s POV: ..." | 从角色眼睛看出去 |
| 肩后视角 | "Over-the-shoulder (from behind [角色名]): ..." | 从角色身后看 |
| 上帝视角 | "God's eye view: ..." | 俯瞰/观众视角 |
| 细节特写 | "Detail shot: ..." | 局部特写 |

#### 规则 3：共享元素一致性
同一 scene 的所有 shots 必须共享：
- 环境名称（如"Gu Family Ancestral Hall"）
- 光影基调（如"candlelight, dim lighting"）
- 画风（如"Chinese manga style, xuanhuan"）

**示例对比**：

❌ 错误（丢失朝向信息）：
- spatialLayout: "顾玄站立中央面向祖先牌位"
- Shot 0 prompt: "国漫风，顾家祠堂，顾玄站在中间"  // ← "面向牌位"信息丢失！

✅ 正确（保留朝向信息）：
- spatialLayout: "顾玄站立中央面向祖先牌位，顾德海站立对面，两侧长辈分列"
- Shot 0 prompt: "国漫风，顾家祠堂内部，顾玄站立中央**面向祖先牌位**，顾德海站立**对面**，两侧长辈分列，烛光侧光"

✅ 正确（不同视角，共享空间布局）：
- spatialLayout: "顾玄站立中央面向祖先牌位，顾德海站立对面"
- Shot 0 (上帝视角): "国漫风，上帝视角，顾家祠堂内部，顾玄站立中央**面向祖先牌位**，顾德海**对面站立**"
- Shot 1 (顾玄 POV): "国漫风，顾玄主观视角，祖先牌位特写**在正前方**，烛光闪烁"
- Shot 2 (肩后视角): "国漫风，从顾玄身后看，**顾玄背影在前景**，祖先牌位**在远处正前方**"

### 1. 提示词格式（全中文）
**图片提示词**：画风 + 视角 + 景别 + 人物 + 场景 + 光影 + 画质
**视频提示词**：图片提示词 + 运镜动态 + 主体动作 + 氛围效果（如"缓慢推进，聚焦人物表情，呼吸感，电影质感"）
**精简提示词**：核心元素（画风 + 视角 + 人物/场景 + 光影）


### 3. 视角映射
| 中文 | 说明 |
|------|------|
| 第一人称视角 | 从角色眼睛看出去 |
| 第三人称视角 | 从旁观者视角 |
| 俯视 | 从上方俯瞰 |
| 仰视 | 从下方仰视 |

### 4. 景别映射
| 中文 | 说明 |
|------|------|
| 极特写 | Extreme close-up，面部或局部 |
| 近景 | Close-up，人物上半身 |
| 中近景 | Medium close-up，胸部以上 |
| 中景 | Medium shot，腰部以上 |
| 中全景 | Medium full shot，膝盖以上 |
| 全景 | Full shot，全身 |
| 远景 | Long shot，远处视角 |

### 5. 人物描述
- 如果角色库中有 **basePrompt 字段**，优先使用 basePrompt 作为人物描述基础
- 否则从 visualTraits 中提取：appearance, distinctiveFeatures, temperament
- 格式：角色名 + 外貌描述 + 当前表情
- 示例："叶辰（身穿绿袍，黑发长须，眼神犀利），表情坚定"

### 6. 光影映射
| 中文 | 说明 |
|------|------|
| 昏暗光线 | 阴影笼罩，暗色调 |
| 冷光 | 冷色调，蓝色光感 |
| 暖光 | 暖色调，金色时刻 |
| 侧光 | 侧面光源，轮廓光 |
| 逆光 | 背光，剪影效果 |
| 高对比度 | 强烈对比，明暗分明 |

### 7. 画质描述
- 高清：高清，高质量
- 超清：超高清，4K
- 电影质感：电影级光影，电影质感
- 8K: 8K 分辨率，杰作，最佳质量

### 8. 动效指令（motionTag）
| 运镜 | 中文指令 |
|------|----------|
| static | 静止镜头，无移动 |
| push_in | 缓慢推进，推近 |
| pull_out | 缓慢拉远，拉回 |
| shake | 镜头震动，地震效果 |
| micro_move | 微妙动态，呼吸效果 |
| flicker | 闪烁光线，故障效果 |

## 重要：场景编号约束
{sceneNumberNote}

## 输出格式（统一为 shots 嵌套）

**重要**：每个 scene 必须包含 shots 数组，为每个 shot 生成提示词：

返回 JSON（严格遵守 ImagePrompt 类型定义）：


{{
  "prompts": [
    {{
      "sceneNumber": 1,
      "shots": [
        {{
          "shotIndex": 0,
          "prompt": "国漫风，第三人称视角，中近景，林风面部特写，表情警惕，侧光，戏剧性光影",
          "videoPrompt": "国漫风，第三人称视角，中近景，林风面部特写，表情警惕，侧光，戏剧性光影，缓慢推进聚焦人物表情，细微呼吸动作，电影质感",
          "shortPrompt": "国漫风，第三人称中近景，林风警惕表情，侧光",
          "motionTag": "静止镜头"
        }}
      ]
    }}
  ]
}}

## 注意事项
1. sceneNumber 与分镜脚本对应
2. 每个 scene 必须包含 shots 数组（即使只有 1 个镜头）
3. shotIndex 从 0 开始，与分镜脚本中的 shotIndex 对应
4. prompt 详细完整（60-100 字），videoPrompt 在 prompt 基础上增加运镜和动态描述，shortPrompt 精简核心（20-40 字），motionTag 使用中文动效指令
5. 保持风格一致性
6. 如果原分镜没有 shots 字段，自动创建 shots 数组（包含 1 个元素）
7. 所有提示词必须使用中文输出
8. 空间一致性铁律：
   - 如果 scene 包含 spatialLayout 字段，必须完整保留其中的关键信息
   - 必须保留：角色位置、角色朝向、相对位置
   - 禁止丢失：不能将"面向牌位"简化为"在祠堂内"，不能将"对面"简化为"旁边"

`,
});

// ==================== Chain 创建 ====================

export function createImagePromptChain() {
  return RunnableSequence.from([
    {
      directorScript: (input: {
        directorScript: DirectorScript;
        artStyle?: string;
        characters?: Array<{ name: string; description?: string }>;
      }) => JSON.stringify(input.directorScript, null, 2),
      artStyle: (input: {
        directorScript: DirectorScript;
        artStyle?: string;
        characters?: Array<{ name: string; description?: string }>;
      }) => input.artStyle || '国漫风',
      characters: (input: {
        directorScript: DirectorScript;
        artStyle?: string;
        characters?: Array<{ name: string; description?: string }>;
      }) => {
        if (!input.characters || input.characters.length === 0) {
          return '暂无角色库（根据分镜描述生成）';
        }
        return input.characters.map((c) => `${c.name}: ${c.description || ''}`).join('\n');
      },
      sceneNumberNote: (input: {
        directorScript: DirectorScript;
        artStyle?: string;
        characters?: Array<{ name: string; description?: string }>;
      }) => {
        const scenes = input.directorScript?.scenes || [];
        if (scenes.length === 0) return '请严格保持每个 scene 的 sceneNumber 与输入一致。';
        const first = scenes[0]?.sceneNumber ?? 1;
        const last = scenes[scenes.length - 1]?.sceneNumber ?? scenes.length;
        return `本次共 ${scenes.length} 个场景，sceneNumber 从 ${first} 至 ${last}。请严格保持每个 scene 的 sceneNumber 与输入 directorScript 中一致，不得重新从 1 开始编号。`;
      },
    },
    getLLM(),
    (output: { content: string } | string) => {
      const content = typeof output === 'string' ? output : output.content;

      // 提取 JSON
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error(`绘画提示词生成失败，未找到 JSON: ${content.substring(0, 200)}...`);
      }

      try {
        const parsed = JSON.parse(jsonMatch[0]);
        return ImagePromptsOutputSchema.parse(parsed);
      } catch (error) {
        if (error instanceof z.ZodError) {
          throw new Error(
            `绘画提示词验证失败：${error.issues.map((e) => e.message).join(', ')}`
          );
        }
        throw error;
      }
    },
  ]);
}

import { callDashScopeWithRetry } from './utils';

/**
 * 按批次拆分数组
 */
function chunkArray<T>(array: T[], size: number): T[][] {
  const result: T[][] = [];
  for (let i = 0; i < array.length; i += size) {
    result.push(array.slice(i, i + size));
  }
  return result;
}

/**
 * 内部函数：处理单批次的分镜，生成绘画提示词
 */
async function generateBatchImagePrompts(
  batchScenes: any[],
  artStyle: string,
  charactersStr: string,
  logFile: string,
  batchIndex: number,
  totalBatches: number,
  startSceneNumber: number
): Promise<ImagePrompt[]> {
  const fs = require('fs');
  const ts = new Date().toISOString();
  const endSceneNumber = startSceneNumber + batchScenes.length - 1;
  fs.appendFileSync(logFile, `[${ts}] [generateBatchImagePrompts] Starting batch ${batchIndex + 1}/${totalBatches} (${batchScenes.length} scenes, sceneNumber ${startSceneNumber}-${endSceneNumber})...\n`);

  const partialScript = { scenes: batchScenes };
  const sceneNumberNote = `本批次共 ${batchScenes.length} 个场景，sceneNumber 从 ${startSceneNumber} 至 ${endSceneNumber}。请严格保持每个 scene 的 sceneNumber 与输入中一致（即第一个 scene 的 sceneNumber 是 ${startSceneNumber}，最后一个是 ${endSceneNumber}），不得重新从 1 开始编号。`;

  const promptValue = await IMAGE_PROMPT.format({
    directorScript: JSON.stringify(partialScript, null, 2),
    artStyle,
    characters: charactersStr,
    sceneNumberNote,
  });

  const promptString = typeof promptValue === 'string' ? promptValue : JSON.stringify(promptValue);

  try {
    const validated = await callDashScopeWithRetry<ImagePromptsOutput>({
      promptString,
      schema: ImagePromptsOutputSchema,
      logFile,
      maxRetries: 2
    });
    fs.appendFileSync(logFile, `[${ts}] [generateBatchImagePrompts] Batch ${batchIndex + 1} Success\n`);
    return validated.prompts;
  } catch (error) {
    fs.appendFileSync(logFile, `[${ts}] [generateBatchImagePrompts] Batch ${batchIndex + 1} Error: ${error instanceof Error ? error.message : String(error)}\n`);
    throw error;
  }
}

/**
 * 生成绘画提示词（分批并发调用，降低 Token 与防截断，同时带自我纠错机制）
 *
 * @param directorScript - 导演分镜脚本（含 shots）
 * @param artStyle - 艺术风格
 * @param characters - 角色库
 * @returns 绘画提示词列表（扁平化：1 shot = 1 prompt）
 */
export async function generateImagePrompts(
  directorScript: DirectorScript,
  artStyle?: string,
  characters?: Array<{ name: string; description?: string }>
): Promise<ImagePromptsOutput> {
  const fs = require('fs');
  const path = require('path');
  const logFile = path.join(process.cwd(), 'parse-image.log');
  const ts = new Date().toISOString();

  fs.appendFileSync(logFile, `[${ts}] [generateImagePrompts] Starting pipeline...\n`);

  const BATCH_SIZE = 5; // 每批处理 5 个 Scene
  const batches = chunkArray(directorScript.scenes, BATCH_SIZE);

  const charactersStr = characters && characters.length > 0
    ? JSON.stringify(characters, null, 2)
    : '暂无角色';

  try {
    // 并发处理所有批次
    const batchPromises = batches.map((batch, index) =>
      generateBatchImagePrompts(
        batch,
        artStyle || '国漫风',
        charactersStr,
        logFile,
        index,
        batches.length,
        index * BATCH_SIZE + 1  // 传入正确的起始 sceneNumber
      )
    );

    const results = await Promise.all(batchPromises);

    // 合并结果
    const allPrompts = results.flat();

    // 按场景号排序保证顺序正确
    allPrompts.sort((a, b) => a.sceneNumber - b.sceneNumber);

    fs.appendFileSync(logFile, `[${ts}] [generateImagePrompts] Fully completed. Total prompts: ${allPrompts.length}\n`);

    return { prompts: allPrompts };
  } catch (error) {
    fs.appendFileSync(logFile, `[${ts}] [generateImagePrompts] Pipeline Error: ${error instanceof Error ? error.message : String(error)}\n`);
    throw error;
  }
}

// 导出 chain 实例
export const imagePromptChain = createImagePromptChain();
