/**
 * Step 2: 导演 Agent - 文案→分镜 + 关键帧 + 时长
 *
 * 职责：将文案（保持原文视角）转换为分镜脚本
 * - 一句台词 = 一个分镜
 * - 自动匹配景别、运镜、时长
 * - 根据文案人称判断视角
 *
 * 输入：文案（保持原文视角）、艺术风格、角色列表、环境列表
 * 输出：{ directorScript: DirectorScript }
 */

import { PromptTemplate } from '@langchain/core/prompts';
import { RunnableSequence } from '@langchain/core/runnables';
import { z } from 'zod';
import { getLLM } from '@/lib/langchain/config';

// ==================== Schema 定义 ====================

/**
 * 分镜类型（保留类型定义供外部使用）
 */

const SceneTypeSchema = z.enum([
  'dialogue',     // 对话 - 仅用于角色对白（引号内的台词）
  'monologue',    // 旁白/独白 - 用于叙述性文案
  'action',       // 动作 - 用于纯动作描写
  'transition',   // 转场 - 用于场景切换
]).describe('分镜类型：dialogue(对话)/monologue(旁白)/action(动作)/transition(转场)，必须使用英文枚举值');

/**
 * 运镜类型（动态漫常用）- 必须使用英文枚举值
 */
const MotionTypeSchema = z.enum([
  'static',      // 静止 - 用于对话/情绪定格
  'push_in',     // 推进（含 slow_push_in）- 用于紧张/聚焦
  'pull_out',    // 拉远 - 用于揭示/结束/留白
  'shake',       // 震动 - 用于爆发/冲击/心跳
  'micro_move',  // 微动 - 用于自然呼吸感
  'flicker',     // 闪烁 - 用于特殊效果
  'slow_pan',    // 慢速平移 - 用于环境展示/叙述过渡
  'zoom_in',     // 变焦推进 - 用于紧张/聚焦/悬念
  'zoom_out',    // 变焦拉远 - 用于揭示/结束
  'pan_left',    // 左摇 - 用于展示左侧内容
  'pan_right',   // 右摇 - 用于展示右侧内容
  'dynamic',     // 动态 - 用于战斗/追逐/冲击
]).describe('运镜类型：必须使用英文枚举值，禁止连续 2 个以上分镜使用相同 motion');

/**
 * 景别类型 - 必须使用英文枚举值
 */
const ShotTypeSchema = z.enum([
  'extreme_closeup',  // 极特写 - 用于极致情绪（愤怒/恐惧/震惊）
  'closeup',          // 近景 - 用于强烈情绪
  'medium_closeup',   // 中近景 - 用于对话场景
  'medium',           // 中景 - 用于叙述场景/配角互动
  'medium_full',      // 中全景 - 用于展示全身动作
  'full',             // 全景 - 用于环境展示
  'long',             // 远景 - 用于大场面/留白
]).describe('景别类型：必须使用英文枚举值，根据情绪强度选择（extreme_closeup→closeup→medium_closeup→medium→medium_full→full→long）');

/**
 * 角色状态（视觉标签）- 用于自动化出图
 */
const CharacterStateSchema = z.object({
  pose: z.string().describe('姿势，如"站立"、"奔跑"、"倒地"、"蹲下"、"坐姿"'),
  expression: z.string().describe('表情，如"愤怒"、"震惊"、"平静"、"喜悦"、"悲伤"、"恐惧"'),
  gaze: z.string().describe('视线方向，如"看向左侧"、"看向右侧"、"低头"、"抬头"、"直视"、"闭眼"'),
}).describe('角色状态：有角色时必填，用于自动化出图');

/**
 * 灯光信息
 */
const LightingSchema = z.object({
  type: z.string().describe('光源类型，如"自然光"、"烛光"、"月光"、"逆光"、"侧光"'),
  mood: z.string().describe('光影氛围，如"明亮"、"昏暗"、"阴郁"、"戏剧性"'),
  direction: z.string().describe('光源方向，如"正面"、"侧面"、"背面"、"顶部"'),
});

/**
 * 镜头语言
 */
const CameraSchema = z.object({
  angle: z.string().describe('拍摄角度，如"平视"、"俯视"、"仰视"、"荷兰角"'),
  movement: z.string().describe('镜头运动，如"固定"、"推进"、"拉远"、"跟随"、"摇摄"'),
});

/**
 * 单个分镜（增强版 - 支持视觉标签）
 */
const SceneSchema = z.object({
  sceneNumber: z.number().describe('镜号，从 1 开始递增'),
  sceneType: SceneTypeSchema.describe('类型：dialogue(对话)/monologue(旁白)/action(动作)/transition(转场)，必须使用英文枚举值'),
  line: z.string().nullable().optional().describe('台词'),

  // 新增：空间布局信息（v8.1.0 解决 shots 不连贯问题）
  spatialLayout: z.string().describe('场景空间布局描述：谁在哪里、朝向哪、环境什么样。每个 scene 必须填写。示例："顾家祠堂内，顾玄站立中央面向祖先牌位，族老分列两侧，烛光从上方照射"'),

  // 新增：shots 字段（核心修改）
  shots: z.array(z.object({
    shotIndex: z.number().describe('子镜头序号，从 0 开始递增'),
    type: z.enum(['speaker', 'listener', 'detail', 'environment', 'transition']).nullable().optional().describe('子镜头类型：speaker(说话者)/listener(听话者)/detail(细节)/environment(环境)/transition(转场)。旁白句使用 environment 或 detail，禁止使用 speaker；只有角色对话才能用 speaker'),
    characterNames: z.array(z.string()).nullable().optional().describe('画面中可见的所有角色名称列表，按视觉重要性排序（首位为说话人/视觉焦点），禁止包含"旁白""narrator"等非角色名称'),
    environmentName: z.string().nullable().optional().describe('环境基准名称，每个 shot 必须依据画面内容准确填写'),
    characterState: CharacterStateSchema.nullable().optional().describe('角色状态：有角色时必填，用于自动化出图'),
    visual: z.object({
      shotType: ShotTypeSchema.describe('景别：必须使用英文枚举值'),
      pov: z.enum(['first_person', 'third_person']).describe('叙述视角：first_person(第一人称"我")/third_person(第三人称"他/她")，根据文案人称判断'),
      description: z.string().describe('画面内容描述，必须包含视角前缀。格式：[视角类型] + [看到的内容]。视角类型：Gu Xuan POV(角色视角)/God\'s eye view(上帝视角)/Over-the-shoulder shot(从角色身后)/Detail shot(局部特写)。竖屏构图 (9:16) 需强调纵向布局，双人交互用"一前一后错落构图"'),
      lighting: z.string().describe('光影描述'),
      lightingDetail: LightingSchema.nullable().optional().describe('详细灯光信息'),
      camera: CameraSchema.nullable().optional().describe('镜头语言'),

    }).describe('画面'),
    motion: MotionTypeSchema.describe('运镜：必须使用英文枚举值，禁止连续 2 个以上分镜使用相同 motion'),
    durationWeight: z.number().min(0.1).max(1).optional().describe('时长权重（0.1-1.0）。用于分配 Scene 总时长到各 shot。权重规则：speaker=1.0, listener=0.6, detail=0.5, environment=0.4, transition=0.3。所有 shots 权重之和应为 1.0 左右'),
    estimatedDuration: z.number().min(300).max(15000).optional().describe('预估时长（毫秒）= Scene 总时长 × 本 shot 权重。actualDuration 由音频生成后填充'),
    actualDuration: z.number().optional().describe('实际时长（毫秒）- 由音频生成后填充'),
    lipSyncText: z.string().nullable().optional().describe('lip-sync 文本（用于口型同步），speaker 类型必须有此字段'),
    soundEffect: z.string().nullable().optional().describe('英文音效描述，用于调用 AI 生成音效。纯音效描述，不要包含人声或 BGM。如："heavy stone door echo, ambient wind"、"sword unsheath, sharp metal clink"、"heavy heartbeat, fast, booming"'),
  })).min(1).describe('子镜头列表（必须至少有 1 个镜头）。长对白自动拆分：≤5 字=1 镜 (speaker)，5-15 字=1 镜 (speaker)，15-30 字=2 镜 (speaker→listener)，>30 字=3 镜 (speaker→listener→speaker)'),

  // 新增：分镜拆分标记
  splitInfo: z.object({
    isSplitShot: z.boolean().optional().describe('是否为长对白拆分出的分镜'),
    splitIndex: z.number().optional().describe('拆分后的分镜序号（1/2/3）'),
    totalSplits: z.number().optional().describe('总拆分数量'),
  }).optional().describe('长对白拆分信息'),
  // 新增：分镜总时长（核心修改 - v8.2.0：必填，由字数计算）
  totalDuration: z.number().min(1000).max(30000).optional().describe('分镜总时长（毫秒）。计算公式：Scene 总时长 = 本 scene 文案字数 × 基准速率 × 情绪系数。旁白基准速率 150ms/字，对话基准速率 300ms/字。情绪系数：tension=1.1, calm=0.85, anger=1.05, sadness=0.75, excitement=1.15, fear=1.05, neutral=1.0'),
});

/**
 * 导演分镜脚本
 */
const DirectorScriptSchema = z.object({
  scenes: z.array(SceneSchema).describe('分镜列表，每 100 字原文产出 4~5 个分镜，不超过 6 个'),
  bgmPrompt: z.string().optional().describe('整段视频的背景音乐提示词，请输出纯英文描述，如 "epic orchestral, tense battle, fast tempo, majestic"'),
});

export type SceneType = z.infer<typeof SceneTypeSchema>;
export type MotionType = z.infer<typeof MotionTypeSchema>;
export type ShotType = z.infer<typeof ShotTypeSchema>;
export type Scene = z.infer<typeof SceneSchema>;
export type DirectorScript = z.infer<typeof DirectorScriptSchema>;

// ==================== Prompt 模板 ====================

const DIRECTOR_PROMPT = new PromptTemplate({
  inputVariables: ['copywriting', 'artStyle', 'characters', 'environments', 'emotionGuide'],
  template: `你是专业抖音动态漫导演，负责将文案改编为适合动态漫拍摄的分镜脚本。

## 输入文案
{copywriting}

## 艺术风格
{artStyle}

## 角色列表（用于识别说话人和角色特征）
{characters}

## 环境列表（用于场景和光影参考）
{environments}

## 情绪节奏参考（Agent 1.5 分析结果，用于指导运镜强度与节奏）
{emotionGuide}

## ⚠️ 格式铁律

**枚举值必须使用英文**（schema 已定义，违反会导致验证失败）：

| 字段 | 有效值 |
|------|--------|
| sceneType | dialogue, monologue, action, transition |
| motion | static, slow_pan, zoom_in, zoom_out, dynamic, shake, push_in, pull_out, micro_move, flicker, pan_left, pan_right |
| shotType | extreme_closeup, closeup, medium_closeup, medium, medium_full, full, long |
| pov | first_person, third_person |
| shot.type | speaker, listener, detail, environment, transition |

**示例**：
- ✅ 正确：\`"sceneType": "dialogue"\`
- ❌ 错误：\`"sceneType": "对话"\`（会导致验证失败）

## 核心规则

### 1. 分镜划分原则（叙述逻辑驱动）
- 一个分镜 = 一段连贯的叙述逻辑单元（而非逐句拆分）
- 同一段落的相邻短句应合并为一个分镜
- 对话（引号内台词）独立成分镜
- **重要**：同一说话人的连续对话应合并为一个分镜，除非有明显情绪转折
- 环境描写与动作描写可合并为一个分镜
- 每 100 字原文产出 4~5 个分镜，不超过 6 个

### 2. 短视频节奏规则（爆款公式）
- **开头钩子（前 3 秒）**：第 1 个分镜必须是高冲击力画面（极特写 + 强情绪或全景大场面），吸引观众停留
- **中段交替节奏**：紧张→舒缓→紧张交替，避免连续 3 个以上同一情绪强度的分镜
- **结尾卡点**：最后一个分镜应制造悬念或情绪高潮（表情定格/关键道具特写/留白），促使观众看下集
- **整体节奏**：15-30 秒短片 = 8~12 个 shots (含拆分)

### 3. 视角规则（增强版）

**基础视角**:
- **文案包含"我"**: 第一人称视角（first_person）
- **文案包含角色名**: 第三人称视角（third_person）

**对话场景视角**:
- 说话人是"我": third_person（看向对话对象）
- 说话人是他人：根据角色库特征设计景别
  * 主角（描述含"主角"、"少年"、"少女"等）：medium_closeup（突出表情）
  * 配角（描述含"仆人"、"守卫"等）：medium（展示互动）
  * 反派（描述含"冷笑"、"阴森"等）：仰视角度，增强压迫感

**根据环境描述设计光影**:
- 祠堂/宫殿/室内：侧光，戏剧性光影
- 户外/自然/天空：自然光，明亮色调
- 夜晚/密室/洞穴：烛光/月光，昏暗氛围
- 战斗/紧张场景：逆光，剪影效果

### 4. 景别选择指南

- 极致情绪 (愤怒/恐惧/震惊)：extreme_closeup（面部特写，强调情绪）
- 强烈情绪 (紧张/坚定)：closeup（近景，突出表情）
- 对话场景：medium_closeup（中近景，展示互动）
- 叙述场景：medium 或 medium_full（中景/中全景）
- 环境展示：full 或 long（全景/远景）

### 5. 运镜选择指南

**核心 6 种运镜**：
- static：静止 - 对话/情绪定格
- slow_pan：慢速平移 - 环境展示/叙述过渡
- zoom_in：推进 - 紧张/聚焦/悬念
- zoom_out：拉远 - 揭示/结束/留白
- dynamic：动态 - 战斗/追逐/冲击
- shake：震动 - 爆发/冲击/心跳

**其他可选**：push_in, pull_out, micro_move, flicker, pan_left, pan_right

**铁律**：禁止连续 2 个以上分镜使用完全相同的 motion

### 6. 时长计算（v8.2.0 核心修改）

**核心概念**：
- **Scene 总时长** = 本 scene 文案字数 × 基准速率 × 情绪系数（由 LLM 计算并填入 totalDuration）
- **Shot 时长** = Scene 总时长 × 本 shot 权重（由 LLM 分配权重，后端计算实际时长）

**步骤 1：计算 Scene 总时长**

| 场景类型 | 基准速率 | 说明 |
|----------|----------|------|
| 旁白/叙述 | 150ms/字 | 正常语速约 1.3x |
| 对话/台词 | 300ms/字 | 对话节奏约 0.6x |

**情绪系数**：
- tension (紧张)：×1.1（语速稍快，时长增加）
- calm (平静)：×0.85（语速慢，时长减少）
- anger (愤怒)：×1.05
- sadness (悲伤)：×0.75（语速最慢，时长最短）
- excitement (兴奋)：×1.15
- fear (恐惧)：×1.05
- neutral (中性)：×1.0

**示例**：
- 旁白："顾家验灵殿内，气氛庄肃穆。" (14 字) → 14 × 150ms × 1.0 = 2100ms
- 对话："经脉闭塞，万中无一。" (8 字) → 8 × 300ms × 1.0 = 2400ms

**步骤 2: 分配 Shot 权重**

| shot 类型 | 权重 | 说明 |
|----------|------|------|
| speaker | 1.0 | 说话者主镜头，完整时长 |
| listener | 0.6 | 听话者反应，较短 |
| detail | 0.5 | 细节特写，短 |
| environment | 0.4 | 环境展示，较短 |
| transition | 0.3 | 转场，最短 |


### 7. 视觉标签

**角色状态（characterState）** - 有角色时必填：
- pose: 姿势（站立/奔跑/倒地/蹲下/坐姿）
- expression: 表情（愤怒/震惊/平静/喜悦/悲伤/恐惧）
- gaze: 视线方向（看向左侧/看向右侧/低头/抬头/直视/闭眼）

**lightingDetail 和 camera 为可选字段**，如有精力可以补充，否则省略。

### 8. 长对白拆分

**对白长度与分镜数**：
- ≤15 字：1 镜（说话者特写）
- 15-30 字：2 镜（说话者 → 听话者）
- >30 字：3 镜（说话者 → 听话者 → 说话者）

**splitInfo 字段说明**：
- 当长对白拆分时使用（>15 字）
- isSplitShot: 是否为拆分出的分镜
- splitIndex: 当前是第几分镜（1/2/3）
- totalSplits: 总拆分数量

### 9. 情绪→运镜映射

- 极致情绪 (愤怒/恐惧/震惊)：shake 或 zoom_in，时长 500-1000ms
- 强烈情绪 (紧张/坚定/喜悦)：zoom_in 或 dynamic，时长 1000-1500ms
- 平缓情绪 (平静/悲伤/回忆)：slow_pan 或 zoom_out 或 static，时长 1500-3000ms

### 10. 微动指令（解决"死人脸"）

在角色分镜的画面描述 (description) 中补充微动标签：
- 基础：breathing, blinking
- 对话：lip-sync, eye_movement
- 可选：hair_motion, cloth_motion
- 示例："林风面部特写，表情警惕，breathing, blinking, natural lip-sync"

### 11. 场景空间一致性铁律

**核心概念**：
- **Scene = 舞台布局**（谁在哪里、朝向哪、环境什么样）
- **Shot = 从某个视角看到的画面**

**规则**：
1. 第一个 shot 必须建立完整空间布局（环境名称 + 角色位置 + 光源位置）
2. 后续 shots 使用视角前缀：[角色名]'s POV / God's eye view / Over-the-shoulder shot / Detail shot
3. 同一 scene 内所有 shots 共享：环境名称、光影基调、画质风格

**示例**：
- ❌ 错误：Shot 0: "祠堂 interior"，Shot 1: "ancestral tablet close-up"（无继承关系）
- ✅ 正确：Scene: "顾家祠堂，顾玄 facing 牌位"，Shot 0 (establishing): "full shot, 顾家祠堂 interior, 顾玄 standing center facing ancestral tablet"，Shot 1 (Gu Xuan's POV): "from Gu Xuan's perspective: ancestral tablet close-up filling the view"

### 12. 构图与音效标签

- **构图 (9:16)**: 竖屏中心构图，双人交互用"一前一后错落构图"
- **bgmPrompt**: 背景音乐描述
- **soundEffect**: 纯音效描述，禁止人声/BGM
  - ✅ "heavy stone door echo, ambient wind"
  - ❌ "sudden voice rise"（人声由 TTS 处理）


## 输出格式

返回 JSON（严格遵守 DirectorScript schema）：

{{
  "scenes": [
    {{
      "sceneNumber": 1,
      "sceneType": "dialogue",
      "line": "林风问：你是谁？",
      "spatialLayout": "暗处巷道，林风站立中央面向黑暗深处，两侧高墙，月光从上方照射",
      "shots": [{{
        "shotIndex": 0,
        "type": "speaker",
        "characterNames": ["林风"],
        "environmentName": "暗处",
        "characterState": {{ "expression": "警惕", "pose": "站立", "gaze": "直视前方" }},
        "visual": {{
          "shotType": "medium_closeup",
          "pov": "third_person",
          "description": "God's eye view: 竖屏中心构图，林风面部特写，表情警惕，breathing, blinking",
          "lighting": "侧光"
        }},
        "motion": "static",
        "durationWeight": 1.0,
        "estimatedDuration": 1200,
        "lipSyncText": "你是谁？",
        "soundEffect": "sudden footstep stop, sharp breath"
      }}],
      "totalDuration": 1200
    }}
  ],
  "bgmPrompt": "tense ambient, low rumble, suspenseful atmosphere"
}}

## 严禁幻觉（Anti-Hallucination 铁律）

- 绝对禁止编造原文中不存在的台词或内心独白
- 绝对禁止将第三人称旁白改写为第一人称角色独白
- 绝对禁止添加原文未出现的对话或感叹
- 允许的改写仅限于：语序微调、过长旁白分句、将原文引号内的对白摘出
- 所有 line 字段必须来自原文或对原文的忠实拆句

## 核心约束（违反会导致验证失败）

1. **spatialLayout**: 每个 scene 必须填写，构建空间布局（谁在哪里、朝向哪、环境什么样）
2. **characterNames**: 每个 shot 必须准确填写，禁止包含"旁白""narrator"等非角色名称
3. **shot.type**: 旁白/叙述句使用 environment 或 detail，只有角色对话才能用 speaker
4. **motion**: 禁止连续 2 个以上分镜使用完全相同的 motion
5. **sceneType**: 必须使用英文（dialogue/monologue/action/transition）
6. **sceneNumber**: 从 1 开始递增；**shotIndex**: 从 0 开始递增
7. **totalDuration**: 每个 scene 必须填写，根据字数和场景类型计算（旁白 150ms/字，对话 300ms/字）
8. **durationWeight**: 每个 shot 必须填写，根据 shot 类型分配权重（speaker=1.0, listener=0.6, detail=0.5, environment=0.4, transition=0.3）
`,
});

// ==================== Chain 创建 ====================

export function createDirectorChain() {
  return RunnableSequence.from([
    {
      copywriting: (input: {
        copywriting: string;
        artStyle?: string;
        characters?: string;
        environments?: string;
      }) => input.copywriting,
      artStyle: (input: {
        copywriting: string;
        artStyle?: string;
        characters?: string;
        environments?: string;
      }) => input.artStyle || '国漫风',
      characters: (input: {
        copywriting: string;
        artStyle?: string;
        characters?: string;
        environments?: string;
      }) => input.characters || '暂无角色',
      environments: (input: {
        copywriting: string;
        artStyle?: string;
        characters?: string;
        environments?: string;
        emotionGuide?: string;
      }) => input.environments || '暂无环境',
      emotionGuide: (input: {
        copywriting: string;
        artStyle?: string;
        characters?: string;
        environments?: string;
        emotionGuide?: string;
      }) => input.emotionGuide || '暂无情绪分析数据（导演请根据文案自行判断节奏）',
    },
    DIRECTOR_PROMPT,
    getLLM(),
    (output: { content: string } | string) => {
      const content = typeof output === 'string' ? output : output.content;

      // 提取 JSON
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error(`导演分镜失败，未找到 JSON: ${content.substring(0, 200)}...`);
      }

      try {
        const rawJson = jsonMatch[0];

        // 轻量级值映射：仅处理极少数的 LLM 幻觉输出（Prompt 已正确引导，理论上不需要）
        const normalizedJson = rawJson
          // sceneType 仅处理极端幻觉情况
          .replace(/"sceneType":\s*"旁白"/g, '"sceneType": "monologue"')
          .replace(/"sceneType":\s*"对话"/g, '"sceneType": "dialogue"')
          .replace(/"sceneType":\s*"narration"/g, '"sceneType": "monologue"')
          // motion 处理中文幻觉（极少见）
          .replace(/"motion":\s*"推进"/g, '"motion": "push_in"')
          .replace(/"motion":\s*"拉远"/g, '"motion": "pull_out"')
          .replace(/"motion":\s*"静止"/g, '"motion": "static"')
          .replace(/"motion":\s*"震动"/g, '"motion": "shake"')
          // shotType 处理中文幻觉（v8.1.0 新增）
          .replace(/"shotType":\s*"极特写"/g, '"shotType": "extreme_closeup"')
          .replace(/"shotType":\s*"近景"/g, '"shotType": "closeup"')
          .replace(/"shotType":\s*"中近景"/g, '"shotType": "medium_closeup"')
          .replace(/"shotType":\s*"中景"/g, '"shotType": "medium"')
          .replace(/"shotType":\s*"中全景"/g, '"shotType": "medium_full"')
          .replace(/"shotType":\s*"全景"/g, '"shotType": "full"')
          .replace(/"shotType":\s*"远景"/g, '"shotType": "long"')
        return DirectorScriptSchema.parse(JSON.parse(normalizedJson));
      } catch (error) {
        if (error instanceof z.ZodError) {
          throw new Error(
            `导演分镜验证失败：${error.issues.map((e) => e.message).join(', ')} `
          );
        }
        // JSON 解析错误，打印详细内容
        console.error('[2-director] JSON 解析失败，原始内容:');
        console.error(content.substring(0, 1000));
        console.error('...');
        console.error('JSON 部分:', jsonMatch[0].substring(0, 500));
        throw error;
      }
    },
  ]);
}

// 导出 chain 实例
export const directorChain = createDirectorChain();

import { callDashScopeWithRetry } from './utils';

/**
 * 生成导演分镜脚本（带重试与防误格式清洗）
 */
export async function generateDirectorScript(input: {
  copywriting: string;
  artStyle?: string;
  characters?: string;
  environments?: string;
  emotionGuide?: string;
}): Promise<DirectorScript> {
  const fs = require('fs');
  const path = require('path');
  const logFile = path.join(process.cwd(), 'parse-director.log');
  const ts = new Date().toISOString();

  fs.appendFileSync(logFile, `[${ts}][generateDirectorScript] Starting...\n`);

  const promptValue = await DIRECTOR_PROMPT.format({
    copywriting: input.copywriting,
    artStyle: input.artStyle || '国漫风',
    characters: input.characters || '暂无角色',
    environments: input.environments || '暂无环境',
    emotionGuide: input.emotionGuide || '暂无情绪分析数据（导演请根据文案自行判断节奏）',
  });

  const promptString = typeof promptValue === 'string' ? promptValue : JSON.stringify(promptValue);

  try {
    const validated = await callDashScopeWithRetry<DirectorScript>({
      promptString,
      schema: DirectorScriptSchema,
      logFile,
      maxRetries: 2
    });

    // v8.2.0: 后处理 - 填充缺失的 totalDuration 和 durationWeight
    const result = {
      ...validated,
      scenes: validated.scenes.map(scene => {
        // 如果 totalDuration 缺失，根据 line 字数估算
        let totalDuration = scene.totalDuration;
        if (totalDuration === undefined) {
          const lineLength = scene.line?.replace(/[^\u4e00-\u9fa5]/g, '').length || 10;
          const isDialogue = scene.sceneType === 'dialogue';
          const baseRate = isDialogue ? 300 : 150;  // 对话 300ms/字，旁白 150ms/字
          totalDuration = lineLength * baseRate;
        }

        // 如果 shots 的 durationWeight 缺失，根据 shot 类型填充
        const shotsWithWeights = scene.shots.map(shot => {
          if (shot.durationWeight === undefined) {
            const weightMap: Record<string, number> = {
              speaker: 1.0,
              listener: 0.6,
              detail: 0.5,
              environment: 0.4,
              transition: 0.3,
            };
            shot.durationWeight = weightMap[shot.type || 'environment'] || 1.0;
          }
          // 如果 estimatedDuration 缺失，根据权重计算
          if (shot.estimatedDuration === undefined) {
            const totalWeight = scene.shots.reduce((sum, s) => sum + (s.durationWeight || 1.0), 0);
            shot.estimatedDuration = Math.round(totalDuration * (shot.durationWeight / totalWeight));
          }
          return shot;
        });

        return {
          ...scene,
          totalDuration,
          shots: shotsWithWeights,
        };
      }),
    };

    fs.appendFileSync(logFile, `[${ts}][generateDirectorScript] Success\n`);
    return result;
  } catch (error) {
    fs.appendFileSync(logFile, `[${ts}][generateDirectorScript] Error: ${error instanceof Error ? error.message : String(error)} \n`);
    throw error;
  }
}
