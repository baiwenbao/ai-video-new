/**
 * Stage 2: Visual Translation Layer - 视觉转换层
 *
 * 合并原 Agent 2+3 的功能：
 * - 导演分镜（Blocking + Cinematography）
 * - 画面提示词生成（Prompt）
 *
 * 输入：EntityLayer + ScriptLayer
 * 输出：BlockingLayer + CinematographyLayer + PromptLayer
 */

import { PromptTemplate } from '@langchain/core/prompts';
import { callDashScopeWithRetry } from './utils';
import type { EntityLayer, ScriptLayer, VisualTranslationOutput } from './types.ir';
import { VisualTranslationOutputSchema } from './types.ir';

// ==================== Prompt 模板 ====================

const VISUAL_TRANSLATION_PROMPT = new PromptTemplate({
  inputVariables: ['entities', 'script', 'artStyle'],
  template: `你是动态漫视觉导演，将剧本转换为分镜和 AI 绘画提示词。

## 输入
- 实体层：{entities}
- 剧本层：{script}
- 艺术风格：{artStyle}

---

## 核心规则

### 1. 场景空间一致性（最高优先级）

**BlockingUnit = 舞台布局**（谁在哪里、朝向哪、环境什么样）
**Shot = 从某个视角看到的画面**

**BlockingUnit 要求**：
1. 完整空间布局描述
2. 角色位置（position）和朝向（orientation）
3. 光源位置和类型

**Shot 要求**：
1. 视角前缀：[角色名]'s POV / God's eye view / Over-the-shoulder / Detail shot
2. 同一 BlockingUnit 共享：环境名称、光影基调、画质风格
3. 禁止丢失角色朝向关系

**示例**：
✅ Blocking: "顾玄站立中央面向祖先牌位，顾德海对面站立"
   Shot 0: "顾玄**面向祖先牌位**，顾德海**对面站立**"
❌ Blocking: "顾玄站立中央面向祖先牌位"
   Shot 0: "顾玄站在祠堂中间"  // 信息丢失

### 2. 分镜划分（智能分镜）

**默认规则（一句话 = 一个画面）**：
- 一个 BlockingUnit = 剧本层的一行（script.lines[i]）
- 一个 BlockingUnit = 一个 Shot（禁止自动拆分多镜头）
- 禁止为同一行文案生成多个视角/景别

**允许拆分的例外情况（必须同时满足）**：
1. 情绪强度 >= 8（重大冲击/反转/对峙）
2. 对话场景：说话人特写 + 听者反应（可 2 个镜头）
3. 关键动作：起始动作 + 结果展示（可 2 个镜头）

**拆分上限**：
- 每个 BlockingUnit 最多 2 个 Shots
- 整集视频中，多镜头场景占比不超过 20%

**示例**：
✅ 单镜头（默认）："顾玄说：我愿意。" → 1 个 BlockingUnit = 1 个 Shot（说话人特写）
✅ 双镜头（情绪强度 9）："灵根测试，上等！" → 1 个 BlockingUnit = 2 个 Shots（测试者震惊表情 + 众人哗然全景）
❌ 过度拆分：禁止为普通叙述生成"全景→中景→特写"三连镜

### 3. 短视频节奏

- **开头（前 3 秒）**: 高冲击力（极特写 + 强情绪或全景）
- **中段**: 按剧本层情绪标注执行（calm→tension→calm 等自然过渡）
- **结尾**: 悬念或情绪高潮（表情定格/关键道具）
- **整体**: 镜头数 = script.lines.length（±20%，允许少量情绪点拆分）

### 4. 视角规则

| 类型 | 前缀格式 |
|------|---------|
| 角色主观 | "[角色名]'s POV: ..." |
| 肩后视角 | "Over-the-shoulder (from behind [角色名]): ..." |
| 上帝视角 | "God's eye view: ..." |
| 细节特写 | "Detail shot: ..." |

### 5. 景别选择

| 情绪强度 | 景别 |
|---------|------|
| 9-10 | extreme_closeup |
| 7-8 | closeup |
| 5-6 | medium_closeup |
| 0-4 | medium/medium_full |
| 环境展示 | full/long |

### 6. 运镜选择（6 种核心）

- static: 静止（对话/情绪定格）
- slow_pan: 慢平移（环境展示/过渡）
- push_in: 推进（紧张/聚焦）
- pull_out: 拉远（揭示/结束）
- dynamic: 动态（战斗/追逐）
- shake: 震动（爆发/冲击）

**铁律**: 禁止连续 2 个以上相同 motion

### 7. 时长计算

**Scene 总时长 = 字数 × 基准速率 × 情绪系数**

| 类型 | 基准速率 |
|------|---------|
| 旁白 | 150ms/字 |
| 对话 | 300ms/字 |

**情绪系数**：tension×1.1, calm×0.85, anger×1.05, sadness×0.75, joy×1.15, fear×1.05, surprise×1.1, determination×1.0

**Shot 权重**：speaker=1.0, listener=0.6, detail=0.5, environment=0.4, transition=0.3

### 8. 角色状态（characterState）

每个 shot 必须描述角色状态：
- pose: 姿势（站立/跪坐/奔跑/倒地）
- expression: 表情（严肃/惊讶/愤怒/微笑）
- gaze: 视线方向（直视前方/看向牌位/低头/侧目）

### 9. 提示词格式（中文）

- **prompt**: 画风 + 视角 + 景别 + 人物 + 场景 + 光影 + 画质
- **videoPrompt**: prompt + 运镜动态 + 主体动作 + 氛围效果
- **shortPrompt**: 核心元素（画风 + 视角 + 人物/场景 + 光影）
- **motionTag**: 中文运镜（"缓慢推进"、"镜头震动"）

### 10. 微动指令

在画面描述中添加：breathing, blinking, lip-sync, eye_movement

示例："林风面部特写，表情警惕，breathing, blinking, natural lip-sync"

---

## 输出格式

JSON（严格遵守 Schema）：

{{
  "blocking": {{
    "units": [{{
      "id": 0,
      "scriptLineIndices": [0, 1],
      "spatialLayout": {{
        "environmentName": "顾家祠堂",
        "description": "顾家祠堂内部，顾玄站立中央面向祖先牌位，顾德海对面站立，烛光从上方照射",
        "lighting": {{ "source": "烛光 + 月光", "type": "侧光", "mood": "戏剧性光影" }},
        "characters": [
          {{ "name": "顾玄", "position": "祠堂中央", "orientation": "面向祖先牌位", "pose": "站立" }},
          {{ "name": "顾德海", "position": "对面", "orientation": "面向顾玄", "pose": "站立" }}
        ]
      }}
    }}]
  }},
  "cinematography": {{
    "units": [{{
      "id": 0,
      "blockingUnitId": 0,
      "shots": [{{
        "shotIndex": 0,
        "type": "environment",
        "characterNames": ["顾玄", "顾德海"],
        "environmentName": "顾家祠堂",
        "characterState": {{
          "pose": "站立",
          "expression": "严肃",
          "gaze": "直视前方"
        }},
        "visual": {{
          "pov": "god_eye",
          "shotType": "full",
          "description": "God's eye view: 竖屏中心构图，顾家祠堂全景，顾玄站立中央面向祖先牌位，顾德海对面站立，烛光侧光",
          "lighting": "侧光，戏剧性光影"
        }},
        "motion": "slow_pan",
        "durationWeight": 0.4,
        "estimatedDuration": 1200,
        "lipSyncText": null,
        "soundEffect": "heavy stone door echo, ambient wind"
      }},{{
        "shotIndex": 1,
        "type": "speaker",
        "characterNames": ["顾德海"],
        "environmentName": "顾家祠堂",
        "characterState": {{
          "pose": "站立",
          "expression": "严肃",
          "gaze": "看向顾玄"
        }},
        "visual": {{
          "pov": "third_person",
          "shotType": "medium_closeup",
          "description": "Over-the-shoulder (from behind Gu Xuan): 顾德海面部特写，表情严肃，breathing, blinking",
          "lighting": "侧光，面部半明半暗"
        }},
        "motion": "static",
        "durationWeight": 1.0,
        "estimatedDuration": 2400,
        "lipSyncText": "经脉闭塞，万中无一。",
        "soundEffect": null
      }}],
      "totalDuration": 3600
    }}]
  }},
  "prompts": {{
    "units": [{{
      "unitId": 0,
      "cinematographyUnitId": 0,
      "shots": [{{
        "shotIndex": 0,
        "prompt": "国漫风，上帝视角，全景，顾家祠堂，顾玄顾德海对峙，烛光侧光，高清细节，8K",
        "videoPrompt": "国漫风，上帝视角，全景，顾家祠堂，顾玄顾德海对峙，烛光侧光，缓慢推进，呼吸动作，电影质感",
        "shortPrompt": "国漫风，上帝视角，顾家祠堂，顾玄顾德海对峙，侧光",
        "motionTag": "缓慢平移"
      }},{{
        "shotIndex": 1,
        "prompt": "国漫风，第三人称视角，中近景，顾德海面部特写，表情严肃，侧光，高清细节",
        "videoPrompt": "国漫风，第三人称视角，中近景，顾德海面部特写，表情严肃，侧光，静止镜头，breathing, blinking, natural lip-sync",
        "shortPrompt": "国漫风，第三人称中近景，顾德海严肃表情，侧光",
        "motionTag": "静止镜头"
      }}]
    }}]
  }}
}}

## 注意事项
1. blocking.units 和 cinematography.units 一一对应（blockingUnitId 关联）
2. 每个 BlockingUnit 必须有完整 spatialLayout
3. 每个 Shot 必须有视角前缀（pov 字段）
4. characterState 必须包含 pose/expression/gaze
5. motion 禁止连续 2 个以上相同
6. durationWeight 之和接近 1.0
7. 提示词使用中文
`,
});

// ==================== 主函数 ====================

/**
 * 视觉转换层：导演分镜 + 画面提示词（1 次 LLM 调用）
 *
 * @param entities - 实体层（角色、环境）
 * @param script - 剧本层（文案 + 情绪）
 * @param artStyle - 艺术风格
 * @returns 视觉转换层输出（BlockingLayer + CinematographyLayer + PromptLayer）
 */
export async function visualTranslation(
  entities: EntityLayer,
  script: ScriptLayer,
  artStyle: string = '国漫风'
): Promise<VisualTranslationOutput> {
  const fs = require('fs');
  const path = require('path');
  const logFile = path.join(process.cwd(), 'parse-visual-translation.log');
  const ts = new Date().toISOString();

  fs.appendFileSync(logFile, `[${ts}] [visualTranslation] Starting...\n`);

  try {
    const promptValue = await VISUAL_TRANSLATION_PROMPT.format({
      entities: JSON.stringify(entities, null, 2),
      script: JSON.stringify(script, null, 2),
      artStyle,
    });

    const promptString = typeof promptValue === 'string' ? promptValue : JSON.stringify(promptValue);

    fs.appendFileSync(logFile, `[${ts}] [visualTranslation] Prompt length: ${promptString.length}\n`);

    const validated = await callDashScopeWithRetry<VisualTranslationOutput>({
      promptString,
      schema: VisualTranslationOutputSchema,
      logFile,
      maxRetries: 2,
    });

    fs.appendFileSync(logFile, `[${ts}] [visualTranslation] Success\n`);
    return validated;
  } catch (error) {
    fs.appendFileSync(logFile, `[${ts}] [visualTranslation] Error: ${error instanceof Error ? error.message : String(error)}\n`);
    throw error;
  }
}

// ==================== 导出 ====================

export { VISUAL_TRANSLATION_PROMPT };
