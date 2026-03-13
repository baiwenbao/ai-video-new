# PasAI 漫解说架构设计

## 项目概述

PasAI 漫解说是一个全自动化视频生成系统，能够将小说文案自动转换为漫解说风格的视频内容。

### 核心能力

- 📝 **文案解析**: 使用 LangChain 将小说内容智能拆解为分镜结构
- 📚 **多章节支持**: 支持批量上传多章节内容，自动合并处理，保持角色跨章节一致性
- 🎭 **人物风格一致性**: 通过参考图系统和视觉特征锚定，确保同一角色在不同章节中外观一致
- 🎨 **智能生图**: 基于火山引擎 Seedream 4.0 生成高质量图像
- 🎬 **动态视频**: 使用 Seedance 1.0 Pro Fast 实现图生视频
- 🔊 **语音合成**: 火山引擎 TTS 生成旁白和角色配音
- 🎥 **自动合成**: FFmpeg 自动合成最终视频

---

## 系统架构

```
┌─────────────────────────────────────────────────────────────────────────┐
│                              Frontend Layer                              │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌─────────────────┐ │
│  │  项目列表   │  │  编辑器     │  │  时间线     │  │  预览播放器     │ │
│  └─────────────┘  └─────────────┘  └─────────────┘  └─────────────────┘ │
│                              ↓ Rematch Store                             │
├─────────────────────────────────────────────────────────────────────────┤
│                              API Layer (Next.js)                         │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌─────────────────┐ │
│  │ /projects   │  │ /scenes     │  │ /generate   │  │ /render         │ │
│  └─────────────┘  └─────────────┘  └─────────────┘  └─────────────────┘ │
├─────────────────────────────────────────────────────────────────────────┤
│                           Business Logic Layer                           │
│  ┌───────────────────────────────────────────────────────────────────┐  │
│  │                    LangGraph Video Agent (串行)                    │  │
│  │  ┌─────────┐    ┌─────────┐    ┌─────────┐    ┌─────────────┐    │  │
│  │  │ 解析    │ -> │TTS+时长 │ -> │ 生图    │ -> │  生视频     │    │  │
│  │  └─────────┘    └─────────┘    └─────────┘    └─────────────┘    │  │
│  │                          ↓ 循环处理每个分镜                        │  │
│  └───────────────────────────────────────────────────────────────────┘  │
│                              ↓ 所有分镜完成后                            │
│  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────────────┐  │
│  │  时间线计算     │  │  FFmpeg 合成    │  │  素材管理               │  │
│  └─────────────────┘  └─────────────────┘  └─────────────────────────┘  │
├─────────────────────────────────────────────────────────────────────────┤
│                           External Services                              │
│  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────────────┐  │
│  │  火山引擎 LLM   │  │  Seedream 4.0   │  │  Seedance 1.0 Pro Fast  │  │
│  │  (文案解析)     │  │  (文生图)       │  │  (图生视频)             │  │
│  └─────────────────┘  └─────────────────┘  └─────────────────────────┘  │
│  ┌─────────────────────────────────────────────────────────────────────┐│
│  │                      火山引擎 TTS (语音合成)                         ││
│  └─────────────────────────────────────────────────────────────────────┘│
├─────────────────────────────────────────────────────────────────────────┤
│                           Data Layer                                     │
│  ┌─────────────────────────────────────────────────────────────────────┐│
│  │                      MongoDB + Mongoose                              ││
│  └─────────────────────────────────────────────────────────────────────┘│
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 核心数据模型 (Golden JSON)

### Project (项目) - v2.0 多章节支持

```typescript
interface Project {
  id: string;
  name: string;
  description?: string;
  status: ProjectStatus;
  
  // 多章节支持
  chapters: Chapter[];              // 章节数组（替代原 scenes 数组）
  chapterOrder: string[];           // 章节顺序 ID 列表
  
  // 角色库（跨章节共享）
  characterLibrary: CharacterProfile[];
  
  // 全局设置
  settings: ProjectSettings;
  
  // 输出配置
  output: ProjectOutput;
  
  createdAt: Date;
  updatedAt: Date;
}

type ProjectStatus = 'draft' | 'processing' | 'completed' | 'error';

interface ProjectSettings {
  // 视觉风格
  artStyle: ArtStyle;
  // 旁白音色
  narrationVoice: VoiceConfig;
  // 默认运动类型
  defaultMotionType: MotionType;
}

interface ProjectOutput {
  // 输出策略：per_chapter 每章独立视频（固定模式，不支持合并所有章节）
  outputStrategy: 'per_chapter';
  // 最终视频路径列表（多章节项目有多个视频）
  finalVideoUrls?: string[];
}

### Chapter (章节) - 新增模型

```typescript
interface Chapter {
  id: string;
  order: number;                    // 章节顺序
  title: string;                    // 章节标题，如 "第1章：弃子"
  
  // 原始内容
  novelContent: string;             // 该章节原始文案
  
  // 分镜数据
  scenes: Scene[];                  // 该章节的分镜数组
  
  // 章节级音频
  audio: ChapterAudio;
  
  // 章节状态
  status: ChapterStatus;
  error?: ChapterError;
  
  // 处理进度（用于进度条展示）
  parseProgress?: ParseProgress;        // 文案解析进度
  processingProgress?: ProcessingProgress; // 素材生成进度
  
  // 待处理队列（用于异步处理）
  pendingCharacters?: PendingCharacter[]; // 待生成参考图的角色
  pendingNarration?: PendingNarration[];  // 待合成音频的旁白
  
  // 章节素材
  assets: ChapterAssets;
  
  createdAt: Date;
  updatedAt: Date;
}

// ChapterStatus 扩展状态（17种，支持细粒度进度追踪）
type ChapterStatus = 
  // 初始状态
  | 'pending'      // 等待处理
  // 解析阶段
  | 'parsing'      // 正在解析文案
  | 'parsed'       // 解析完成，等待处理
  // 处理阶段 - 准备
  | 'preparing_characters'  // 准备角色参考图
  | 'preparing_narration'   // 准备旁白音频
  // 处理阶段 - 生成
  | 'generating_images'     // 生成场景图片
  | 'generating_videos'     // 生成场景视频
  | 'generating_audio'      // 生成音频（备用）
  // 处理阶段 - 渲染
  | 'rendering'    // FFmpeg 最终合成
  // 完成/错误
  | 'completed'    // 全部完成
  | 'error'        // 处理失败
  // 兼容旧状态
  | 'processing';  // 通用处理中（向后兼容）

interface ChapterAudio {
  // 该章节的完整旁白路径
  narrationPath?: string;
  // 该章节的总时长 (ms)
  duration?: number;
}

interface ChapterAssets {
  // 该章节的独立视频
  videoPath?: string;
  videoUrl?: string;
  // 该章节的绝对时间范围（在全集中）
  timeline?: {
    start: number;
    end: number;
  };
}

interface ChapterError {
  step: string;
  message: string;
  timestamp?: Date;
}
```

### Scene (分镜) - 更新

```typescript
interface Scene {
  id: string;
  order: number;                   // 分镜顺序（章节内）
  globalOrder?: number;            // 全局顺序（跨章节）
  
  narration: string;               // 旁白文本
  visual: SceneVisual;             // 视觉配置（重构）
  
  // 角色引用（引用 characterLibrary）
  characters: SceneCharacterRef[];
  soundEffects: SoundEffect[];
  
  audio: SceneAudio;
  timeline: Timeline;
  assets: SceneAssets;
}

interface SceneVisual {
  prompt: string;                  // 场景视觉描述
  motionType: MotionType;
  // 参考图配置（用于人物一致性）
  referenceImages?: ReferenceImage[];
}

type MotionType = 'zoom_in' | 'zoom_out' | 'pan_left' | 'pan_right' | 'static';

interface ReferenceImage {
  characterName: string;           // 关联的角色名称
  imageUrl: string;                // 参考图 URL
  weight?: number;                 // 参考权重 0-1，默认 0.8
}

interface SceneCharacterRef {
  name: string;                    // 角色名称（引用 characterLibrary）
  dialogue?: string;               // 对白内容
  // 该角色在此场景的表情/姿态
  expression?: string;
  pose?: string;
}

interface SoundEffect {
  effect: string;
  timing?: number;                 // 相对于场景开始的时间 (ms)
}

interface SceneAudio {
  narrationRange: [number, number]; // 旁白在章节音频中的 [start, end] (ms)
  characterPieces: CharacterPiece[];
  bufferTime: number;               // 呼吸感缓冲时间，默认 300ms
}

interface CharacterPiece {
  name: string;
  path: string;
  duration: number;
}

interface Timeline {
  finalStart: number;              // 在章节内的开始时间 (ms)
  finalEnd: number;                // 在章节内的结束时间 (ms)
  globalStart?: number;            // 在全集内的开始时间 (ms)
  globalEnd?: number;              // 在全集内的结束时间 (ms)
}

interface SceneAssets {
  imagePath?: string;
  videoPath?: string;
  imageUrl?: string;
  videoUrl?: string;
}
```

### CharacterProfile (角色档案) - 人物风格一致性核心

```typescript
interface CharacterProfile {
  name: string;                    // 角色名称
  
  // 视觉特征（用于文生图一致性）
  visual: CharacterVisual;
  
  // 语音配置
  voice: VoiceConfig;
  
  // 元数据
  metadata: CharacterMetadata;
}

interface CharacterVisual {
  // 基础视觉描述（由 LLM 从文案中提取）
  basePrompt: string;
  
  // 视觉特征标签
  traits: VisualTraits;
  
  // 参考图系统（核心一致性保障）
  referenceImages: CharacterReferenceImage[];
  
  // 服装/造型变体
  outfits: CharacterOutfit[];
}

interface VisualTraits {
  // 外貌特征
  appearance: string;              // 如: "黑发少年，眼神坚毅，身材修长"
  // 年龄外观
  ageApparent: string;             // 如: "18岁左右"
  // 标志性特征
  distinctiveFeatures: string[];   // 如: ["剑眉", "嘴角微扬", "疤痕"]
  // 气质
  temperament: string;             // 如: "沉默寡言但内心炽热"
}

interface CharacterReferenceImage {
  id: string;
  // 图片来源
  source: 'generated' | 'uploaded';
  // 图片 URL
  url: string;
  // 是否为主参考图（用于优先匹配）
  isPrimary: boolean;
  // 图片描述/标签
  description?: string;
  // 生成时的 seed（用于复现）
  seed?: number;
  // 创建时间
  createdAt: Date;
}

interface CharacterOutfit {
  name: string;                    // 如: "青云宗弟子服"
  description: string;             // 详细描述
  referenceImage?: string;         // 服装参考图 URL
}

interface VoiceConfig {
  voiceType: string;               // 火山引擎音色 ID
  name: string;                    // 音色名称
  speed?: number;
  pitch?: number;
}

interface CharacterMetadata {
  // 首次出现章节
  firstAppearance: number;
  // 出现频率
  appearanceCount: number;
  // 角色类型
  type: 'protagonist' | 'major' | 'minor' | 'narrator';
  // 备注
  notes?: string;
}

interface ArtStyle {
  name: string;                    // 如: "动漫风格"
  modifiers: string[];             // 如: ["高清细节", "色彩鲜艳", "电影级光影"]
}
```

### 完整数据结构示例

```typescript
// 项目完整结构示例
const exampleProject: Project = {
  id: 'proj_123',
  name: '逆天',
  description: '仙侠玄幻漫解说',
  status: 'processing',
  
  chapters: [
    {
      id: 'chap_1',
      order: 1,
      title: '第1章：弃子',
      novelContent: '顾家祠堂内...',
      scenes: [
        {
          id: 'scene_1_1',
          order: 1,
          narration: '顾家祠堂内，气氛凝重...',
          visual: {
            prompt: '古色古香的祠堂内部，香火缭绕',
            motionType: 'zoom_in',
            referenceImages: [
              { characterName: '顾玄', imageUrl: 'https://...', weight: 0.8 }
            ]
          },
          characters: [
            { name: '顾玄', expression: '愤怒压抑' }
          ],
          // ...
        }
      ],
      status: 'completed',
      // ...
    }
  ],
  
  characterLibrary: [
    {
      name: '顾玄',
      visual: {
        basePrompt: '黑发少年，眼神坚毅，身穿青云宗弟子服',
        traits: {
          appearance: '黑发少年，身材修长，眼神坚毅',
          ageApparent: '18岁左右',
          distinctiveFeatures: ['剑眉', '眼神不屈'],
          temperament: '沉默寡言但内心炽热'
        },
        referenceImages: [
          {
            id: 'ref_1',
            source: 'generated',
            url: 'https://...',
            isPrimary: true,
            description: '顾玄标准形象',
            seed: 12345
          }
        ],
        outfits: [
          {
            name: '青云宗弟子服',
            description: '青色长袍，腰系白玉带'
          }
        ]
      },
      voice: {
        voiceType: 'zh_male_shaonianzixin_moon_bigtts',
        name: '少年音',
        speed: 1.0
      },
      metadata: {
        firstAppearance: 1,
        appearanceCount: 85,
        type: 'protagonist'
      }
    }
  ],
  
  settings: {
    artStyle: {
      name: '仙侠动漫',
      modifiers: ['高清细节', '电影级光影', '玄幻氛围']
    },
    narrationVoice: {
      voiceType: 'BV001_streaming',
      name: '温柔女声'
    },
    defaultMotionType: 'static'
  },
  
  output: {
    mergeStrategy: 'merged',
    chapterTransition: 'fade'
  }
};
```

---

## 核心工作流

### 多章节处理总流程

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                        多章节上传与处理流程                                    │
└─────────────────────────────────────────────────────────────────────────────┘

用户上传多章节文件 (支持 .txt / .md 批量上传)
     │
     ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                           章节解析阶段                                        │
│  ┌────────────────────────────────────────────────────────────────────────┐ │
│  │  1. 按文件名/内容自动识别章节标题和顺序                                   │ │
│  │  2. 为每章创建 Chapter 记录 (status: 'pending')                         │ │
│  │  3. 初始化空 characterLibrary                                           │ │
│  └────────────────────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────┬───────────────────────────────────────┘
                                      │
                                      ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                      LangChain 全局解析阶段                                   │
│  ┌────────────────────────────────────────────────────────────────────────┐ │
│  │  第一遍扫描：提取所有章节的角色信息                                        │ │
│  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐                     │ │
│  │  │ 章节解析 1  │  │ 章节解析 2  │  │ 章节解析 N  │  ← 并行解析          │ │
│  │  └──────┬──────┘  └──────┬──────┘  └──────┬──────┘                     │ │
│  │         │                │                │                            │ │
│  │         └────────────────┼────────────────┘                            │ │
│  │                          ▼                                              │ │
│  │              ┌─────────────────────┐                                   │ │
│  │              │   角色库合并去重     │  ← 合并所有章节的角色，建立全局角色库  │ │
│  │              └──────────┬──────────┘                                   │ │
│  │                         │                                               │ │
│  │                         ▼                                               │ │
│  │              ┌─────────────────────┐                                   │ │
│  │              │ 角色视觉特征统一生成  │  ← LLM 为每个角色生成统一视觉描述     │ │
│  │              └─────────────────────┘                                   │ │
│  └────────────────────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────┬───────────────────────────────────────┘
                                      │
                                      ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                      角色参考图生成阶段                                       │
│  ┌────────────────────────────────────────────────────────────────────────┐ │
│  │  为每个主要角色生成基准参考图：                                            │ │
│  │                                                                         │ │
│  │  ┌─────────────┐                                                       │ │
│  │  │  顾玄       │ → Seedream → 参考图1 (isPrimary: true)                 │ │
│  │  │  主角       │ → Seedream → 参考图2 (不同角度/表情)                    │ │
│  │  └─────────────┘                                                       │ │
│  │  ┌─────────────┐                                                       │ │
│  │  │  苏小婉     │ → Seedream → 参考图1 (isPrimary: true)                 │ │
│  │  └─────────────┘                                                       │ │
│  │  ...                                                                    │ │
│  │                                                                         │ │
│  │  参考图存入 characterLibrary[].visual.referenceImages                   │ │
│  └────────────────────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────┬───────────────────────────────────────┘
                                      │
                                      ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                      章节处理阶段 (按顺序串行)                                 │
│  ┌────────────────────────────────────────────────────────────────────────┐ │
│  │                                                                         │ │
│  │   ┌─────────────────────────────────────────────────────────────────┐  │ │
│  │   │                     第 N 章处理流程                               │  │ │
│  │   │                                                                 │  │ │
│  │   │  ┌──────────────┐                                              │  │ │
│  │   │  │ 分镜解析     │  ← LangChain 解析章节内容，生成分镜            │  │ │
│  │   │  │ (注入角色库)  │    每个 scene 引用 characterLibrary          │  │ │
│  │   │  └──────┬───────┘                                              │  │ │
│  │   │         │                                                      │  │ │
│  │   │         ▼                                                      │  │ │
│  │   │  ┌──────────────┐                                              │  │ │
│  │   │  │ 批量旁白 TTS │  ← with_timestamp=true，一次调用              │  │ │
│  │   │  └──────┬───────┘                                              │  │ │
│  │   │         │                                                      │  │ │
│  │   │         ▼                                                      │  │ │
│  │   │  ┌──────────────────────────────────────────────────────────┐  │  │ │
│  │   │  │              分镜处理循环 (串行)                           │  │  │ │
│  │   │  │                                                            │  │  │ │
│  │   │  │   对每个分镜:                                               │  │  │ │
│  │   │  │   1. TTS 角色对白                                          │  │  │ │
│  │   │  │   2. Seedream 生图 ← 注入角色参考图保持一致性               │  │  │ │
│  │   │  │   3. Seedance 生视频                                       │  │  │ │
│  │   │  │                                                            │  │  │ │
│  │   │  └──────────────────────────────────────────────────────────┘  │  │ │
│  │   │         │                                                      │  │ │
│  │   │         ▼                                                      │  │ │
│  │   │  ┌──────────────┐                                              │  │ │
│  │   │  │ 章节时间线   │  ← 计算章节内时间轴                            │  │ │
│  │   │  │ 计算        │                                              │  │ │
│  │   │  └──────┬───────┘                                              │  │ │
│  │   │         │                                                      │  │ │
│  │   │         ▼                                                      │  │ │
│  │   │  ┌──────────────┐                                              │  │ │
│  │   │  │ FFmpeg 合成  │  ← 生成本章视频                                │  │ │
│  │   │  │ chapter_N.mp4│                                              │  │ │
│  │   │  └──────────────┘                                              │  │ │
│  │   │                                                                 │  │ │
│  │   └─────────────────────────────────────────────────────────────────┘  │ │
│  │                          │                                            │ │
│  │                          ▼                                            │ │
│  │              继续处理下一章节...                                        │ │
│  │                                                                         │ │
│  └────────────────────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────┬───────────────────────────────────────┘
                                      │
                             所有章节处理完成
                                      │
                                      ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                           最终合成阶段                                       │
│                                                                             │
│   根据 output.mergeStrategy:                                                │
│                                                                             │
│   'per_chapter':                                                           │
│     每章独立视频，提供章节列表下载                                            │
│                                                                             │
│   'merged':                                                                 │
│     ┌─────────────────────────────────────────────────────────────────┐    │
│     │  合并所有章节视频                                                  │    │
│     │  chapter_1.mp4 + chapter_2.mp4 + ... + chapter_N.mp4             │    │
│     │                          │                                       │    │
│     │                          ▼                                       │    │
│     │  添加章节间过渡效果 (fade/dissolve/cut)                            │    │
│     │                          │                                       │    │
│     │                          ▼                                       │    │
│     │                  final_video.mp4                                 │    │
│     └─────────────────────────────────────────────────────────────────┘    │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

### 单章节详细处理流程

### 关键优化：批量旁白合成

利用火山引擎 TTS API 的 `with_timestamp` 参数，**一次调用**生成所有旁白：

```
分镜1旁白 + "\n\n" + 分镜2旁白 + "\n\n" + ... + 分镜N旁白
                    │
                    ▼
            TTS API (with_timestamp=true)
                    │
                    ▼
    ┌─────────────────────────────────────┐
    │ 返回:                                │
    │ - 完整音频 (full_narration.mp3)      │
    │ - 时间戳数组:                        │
    │   [{text: "分镜1...", start:0, end:X}│
    │    {text: "分镜2...", start:X, end:Y}│
    │    ...]                              │
    └─────────────────────────────────────┘
                    │
                    ▼
    映射时间戳到各分镜的 narrationRange
```

**优势**：
- 减少API调用次数 (N次 → 1次)
- 无需 ffprobe 获取时长
- 时间戳精确，音频连续无间隙

### 单分镜详细处理流程

```
分镜数据 (narration已获取时间戳, characters[])
    │
    ├─ narrationRange 已在批量旁白合成时设置
    │
    ▼
┌──────────────┐
│ TTS 角色对白  │
│ (批量短文本)  │
└──────┬───────┘
       │
       ▼
┌──────────────┐
│ 保存各角色    │
│ 对白 .mp3     │
└──────┬───────┘
       │
       ▼
┌──────────────────────────────────────────────────────────────┐
│                    Seedream 4.0 生图                          │
│                                                               │
│  输入:                                                        │
│  - scene.visual.prompt (场景描述)                             │
│  - scene.characters[] (角色列表)                              │
│  - characterLibrary (角色库，含参考图)                         │
│                                                               │
│  处理:                                                        │
│  1. 根据 characters[] 从 characterLibrary 获取角色信息          │
│  2. 构建带参考图的生图请求:                                     │
│     - image: [角色1参考图, 角色2参考图, ...]                   │
│     - prompt: 场景描述 + 角色视觉特征 + 风格修饰                │
│  3. 调用 generateImageWithReference API                       │
│                                                               │
└──────────────────────────────────────────────────────────────┘
       │
       ▼
┌──────────────┐
│ Seedance 1.0 │
│  图生视频    │
└──────┬───────┘
       │
       ▼
 分镜素材完成
```

---

## 人物风格一致性策略

### 核心原理

人物风格一致性通过 **参考图系统** 实现，确保同一角色在不同章节、不同场景中外观保持一致。

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                        人物一致性保障体系                                     │
└─────────────────────────────────────────────────────────────────────────────┘

1. 角色视觉特征提取
   ┌─────────────────────────────────────────────────────────────────────┐
   │  LangChain 解析阶段:                                                 │
   │  - 从所有章节中提取角色信息                                           │
   │  - LLM 生成统一的视觉特征描述 (basePrompt)                            │
   │  - 提取标志性特征 (distinctiveFeatures)                              │
   │  - 记录服装变体 (outfits)                                            │
   └─────────────────────────────────────────────────────────────────────┘

2. 基准参考图生成
   ┌─────────────────────────────────────────────────────────────────────┐
   │  为每个主要角色生成 1-3 张基准参考图:                                  │
   │                                                                     │
   │  ┌─────────────────────────────────────────────────────────────┐   │
   │  │ 角色名称: 顾玄                                               │   │
   │  │ basePrompt: "黑发少年，眼神坚毅，身穿青云宗弟子服"              │   │
   │  │ traits:                                                      │   │
   │  │   - 外貌: "黑发少年，身材修长，眼神坚毅"                       │   │
   │  │   - 年龄: "18岁左右"                                         │   │
   │  │   - 标志特征: ["剑眉", "眼神不屈"]                            │   │
   │  │   - 气质: "沉默寡言但内心炽热"                                │   │
   │  └─────────────────────────────────────────────────────────────┘   │
   │                          │                                         │
   │                          ▼                                         │
   │  ┌──────────────────────────────────────────────────────────────┐  │
   │  │                    Seedream 生图                              │  │
   │  │                                                               │  │
   │  │  参考图1 (primary):                                           │  │
   │  │    prompt: "黑发少年，剑眉，眼神坚毅不屈，正面肖像，            │  │
   │  │            青云宗弟子服，仙侠动漫风格，高清细节"                 │  │
   │  │    → 生成标准形象，设为 isPrimary: true                        │  │
   │  │                                                               │  │
   │  │  参考图2 (可选):                                              │  │
   │  │    prompt: "黑发少年，剑眉，侧脸，..."                         │  │
   │  │    → 生成不同角度/表情                                        │  │
   │  │                                                               │  │
   │  │  保存 seed 以便复现相似风格                                    │  │
   │  └──────────────────────────────────────────────────────────────┘  │
   │                                                                     │
   └─────────────────────────────────────────────────────────────────────┘

3. 场景生图时注入参考图
   ┌─────────────────────────────────────────────────────────────────────┐
   │                                                                     │
   │  场景: "顾玄站在青云宗演武场上，面对对手"                             │
   │  角色: [顾玄, 柳如风]                                               │
   │                                                                     │
   │  生图请求:                                                          │
   │  ┌───────────────────────────────────────────────────────────────┐ │
   │  │ {                                                              │ │
   │  │   "model": "doubao-seedream-4-0-250828",                       │ │
   │  │   "prompt": "青云宗演武场，阳光明媚，两位少年对峙，              │ │
   │  │              顾玄(黑发少年，剑眉，眼神坚毅，青云宗弟子服)，       │ │
   │  │              柳如风(白发青年，傲慢神态)，                       │ │
   │  │              仙侠动漫风格，电影级光影，高清细节",                 │ │
   │  │   "image": [                                                   │ │
   │  │     "https://.../顾玄_reference_primary.png",  // 顾玄参考图    │ │
   │  │     "https://.../柳如风_reference.png"         // 柳如风参考图  │ │
   │  │   ],                                                           │ │
   │  │   "size": "2K",                                                │ │
   │  │   "sequential_image_generation": "auto"                        │ │
   │  │ }                                                              │ │
   │  └───────────────────────────────────────────────────────────────┘ │
   │                                                                     │
   │  参考图权重说明:                                                     │
   │  - primary 参考图优先级最高                                          │
   │  - weight 参数控制参考程度 (0-1)                                    │
   │  - 建议值 0.7-0.9，过高可能导致场景不自然                             │
   │                                                                     │
   └─────────────────────────────────────────────────────────────────────┘

4. 跨章节一致性保障
   ┌─────────────────────────────────────────────────────────────────────┐
   │                                                                     │
   │  第1章 → 使用角色参考图生图                                          │
   │    ↓                                                                │
   │  第2章 → 使用同一角色参考图生图 (角色外观一致)                        │
   │    ↓                                                                │
   │  第N章 → 始终使用同一角色参考图库                                     │
   │                                                                     │
   │  如果某章出现新的服装/造型变化:                                       │
   │  1. 为该角色添加新 outfit                                            │
   │  2. 可选: 为新造型生成额外参考图                                      │
   │  3. 在 scene.visual.referenceImages 中指定使用哪张参考图              │
   │                                                                     │
   └─────────────────────────────────────────────────────────────────────┘
```

### 参考图管理策略

```typescript
// 角色参考图生命周期
interface ReferenceImageLifecycle {
  // 1. 初始化阶段
  initialization: {
    trigger: '项目创建时';
    action: '为每个主要角色生成 primary 参考图';
    count: '每个主角 1-3 张';
  };
  
  // 2. 优化阶段（可选）
  optimization: {
    trigger: '用户手动上传更好的参考图';
    action: '将上传的图片设为 primary，AI 生成的降级';
  };
  
  // 3. 扩展阶段
  extension: {
    trigger: '角色出现新造型/服装';
    action: '生成新的参考图，保留原有的';
  };
}

// 参考图选择策略
function selectReferenceImages(
  character: CharacterProfile,
  scene: Scene
): string[] {
  const refs: string[] = [];
  
  // 1. 优先使用 primary 参考图
  const primaryRef = character.visual.referenceImages.find(r => r.isPrimary);
  if (primaryRef) {
    refs.push(primaryRef.url);
  }
  
  // 2. 如果场景指定了特定造型，查找对应参考图
  if (scene.visual.referenceImages) {
    for (const sceneRef of scene.visual.referenceImages) {
      if (sceneRef.characterName === character.name) {
        refs.push(sceneRef.imageUrl);
      }
    }
  }
  
  // 3. 限制最多 3 张参考图（API 限制）
  return refs.slice(0, 3);
}
```

### 提示词构建策略

```typescript
// 构建带角色一致性的生图提示词
function buildConsistentImagePrompt(
  scene: Scene,
  characterLibrary: CharacterProfile[],
  artStyle: ArtStyle
): string {
  // 1. 场景基础描述
  const scenePrompt = scene.visual.prompt;
  
  // 2. 角色描述（从角色库获取统一特征）
  const characterPrompts = scene.characters.map(charRef => {
    const profile = characterLibrary.find(c => c.name === charRef.name);
    if (!profile) return '';
    
    // 组合视觉特征
    const parts = [
      charRef.name,
      profile.visual.traits.appearance,
      profile.visual.traits.distinctiveFeatures.join('、'),
    ];
    
    // 如果有表情/姿态指定
    if (charRef.expression) {
      parts.push(`表情${charRef.expression}`);
    }
    if (charRef.pose) {
      parts.push(`姿态${charRef.pose}`);
    }
    
    return parts.join('，');
  }).filter(Boolean);
  
  // 3. 风格修饰
  const styleModifiers = artStyle.modifiers.join('，');
  
  // 4. 组合最终提示词
  return [
    `场景: ${scenePrompt}`,
    `角色: ${characterPrompts.join('；')}`,
    `风格: ${artStyle.name}，${styleModifiers}`,
  ].join('\n');
}
```

### 关键处理步骤说明

| 步骤 | 输入 | 输出 | 说明 |
|------|------|------|------|
| 批量旁白 TTS | 所有分镜旁白文本 | `full_narration.mp3` + 时间戳 | **一次调用**，`with_timestamp=true` |
| 更新 narrationRange | TTS 时间戳 | `[start, end]` | 映射到各分镜 |
| TTS 角色对白 | `scene.characters[].dialogue` | `char_N.mp3` | 批量短文本合成 |
| Seedream 生图 | `visualPrompt` + 角色库 | 图片 URL | 注入角色视觉特征 |
| Seedance 生视频 | 图片 + `motionType` | 视频 URL | 根据预估时长选择  |
| 时间线计算 | 所有分镜时长 | `finalStart`, `finalEnd` | 计算绝对时间轴 |
| FFmpeg 合成 | 视频 + 音频 | 最终视频 | 音视频同步合成 |

---

## 关键算法

### 1. 多章节批量解析算法

```typescript
// 并行解析所有章节，合并角色库
async function parseMultipleChapters(
  chapters: { id: string; content: string; order: number }[],
  options: { projectId: string }
): Promise<{
  parsedChapters: Chapter[];
  characterLibrary: CharacterProfile[];
}> {
  // 1. 并行解析每个章节的分镜结构
  const parseResults = await Promise.all(
    chapters.map(async (chap) => {
      const result = await scriptParserChain.invoke({
        content: chap.content,
      });
      return {
        chapterId: chap.id,
        order: chap.order,
        scenes: result.scenes,
        characters: result.characters, // 该章节出现的角色
      };
    })
  );
  
  // 2. 合并所有章节的角色，去重
  const allCharacters = parseResults.flatMap(r => r.characters);
  const mergedCharacters = mergeCharacters(allCharacters);
  
  // 3. 为每个角色生成统一的视觉特征
  const characterLibrary = await Promise.all(
    mergedCharacters.map(async (char) => {
      // LLM 生成视觉特征描述
      const visualTraits = await generateVisualTraits(char);
      return {
        name: char.name,
        visual: {
          basePrompt: visualTraits.basePrompt,
          traits: visualTraits.traits,
          referenceImages: [], // 稍后生成
          outfits: visualTraits.outfits,
        },
        voice: char.voice,
        metadata: {
          firstAppearance: char.firstAppearance,
          appearanceCount: char.appearanceCount,
          type: char.type,
        },
      };
    })
  );
  
  // 4. 为主要角色生成参考图
  const mainCharacters = characterLibrary.filter(
    c => c.metadata.type === 'protagonist' || c.metadata.type === 'major'
  );
  
  for (const char of mainCharacters) {
    const refImage = await generateCharacterReferenceImage(char);
    char.visual.referenceImages.push(refImage);
  }
  
  // 5. 构建解析后的章节数据
  const parsedChapters = parseResults.map((result, index) => ({
    id: result.chapterId,
    order: result.order,
    title: extractChapterTitle(chapters[index].content),
    novelContent: chapters[index].content,
    scenes: result.scenes,
    status: 'parsed' as const,
    createdAt: new Date(),
    updatedAt: new Date(),
  }));
  
  return { parsedChapters, characterLibrary };
}

// 角色合并去重
function mergeCharacters(
  characters: RawCharacter[]
): MergedCharacter[] {
  const charMap = new Map<string, MergedCharacter>();
  
  for (const char of characters) {
    const existing = charMap.get(char.name);
    if (existing) {
      // 合并出现信息
      existing.appearanceCount++;
      existing.firstAppearance = Math.min(
        existing.firstAppearance,
        char.chapterOrder
      );
      // 合并服装变体
      if (char.outfit && !existing.outfits.includes(char.outfit)) {
        existing.outfits.push(char.outfit);
      }
    } else {
      charMap.set(char.name, {
        name: char.name,
        description: char.description,
        voice: char.voice,
        type: char.type,
        firstAppearance: char.chapterOrder,
        appearanceCount: 1,
        outfits: char.outfit ? [char.outfit] : [],
      });
    }
  }
  
  return Array.from(charMap.values());
}
```

### 2. 批量旁白时间戳映射（章节级）

利用火山引擎 TTS 的 `with_timestamp` 参数，一次调用获取所有旁白的时间戳：

```typescript
interface NarrationSegment {
  sceneIndex: number;
  text: string;
}

interface TimestampEntry {
  text: string;
  start: number;  // ms
  end: number;    // ms
}

async function synthesizeNarrationsBatch(
  segments: NarrationSegment[],
  options: { voiceType: string; projectId: string }
): Promise<{
  audioData: Buffer;
  duration: number;
  sceneTimestamps: Array<{
    sceneIndex: number;
    start: number;
    end: number;
  }>;
}> {
  // 合并所有旁白，用分隔符连接
  const separator = '\n\n';
  const fullText = segments.map(s => s.text).join(separator);
  
  // 调用 TTS API，启用时间戳
  const response = await axios.post(TTS_URL, {
    request: {
      text: fullText,
      with_timestamp: true,  // 关键参数
    },
    // ... 其他配置
  });
  
  // 解析时间戳
  const timestamps: TimestampEntry[] = JSON.parse(response.headers['x-timestamp']);
  
  // 映射时间戳到各分镜
  const sceneTimestamps = mapTimestampsToScenes(segments, timestamps);
  
  return { audioData, duration, sceneTimestamps };
}

function mapTimestampsToScenes(
  segments: NarrationSegment[],
  timestamps: TimestampEntry[]
): SceneTimestamp[] {
  const result: SceneTimestamp[] = [];
  let timestampIndex = 0;
  
  for (const segment of segments) {
    const segmentTextLength = segment.text.length;
    let matchedLength = 0;
    let segmentStart = -1;
    let segmentEnd = -1;
    
    // 匹配该分镜对应的时间戳
    while (timestampIndex < timestamps.length && matchedLength < segmentTextLength) {
      const ts = timestamps[timestampIndex];
      if (segmentStart === -1) segmentStart = ts.start;
      segmentEnd = ts.end;
      matchedLength += ts.text.length;
      timestampIndex++;
    }
    
    if (segmentStart !== -1 && segmentEnd !== -1) {
      result.push({
        sceneIndex: segment.sceneIndex,
        start: segmentStart,
        end: segmentEnd,
      });
    }
  }
  
  return result;
}
```

### 3. 多章节时间线计算

```typescript
// 计算章节内和跨章节的时间线
function calculateMultiChapterTimeline(
  chapters: Chapter[]
): Chapter[] {
  let globalPointer = 0;
  
  return chapters.map(chapter => {
    let chapterPointer = 0;
    
    // 计算章节内每个分镜的时间
    const scenesWithTimeline = chapter.scenes.map(scene => {
      const narrationDuration = 
        scene.audio.narrationRange[1] - scene.audio.narrationRange[0];
      const characterDuration = 
        scene.audio.characterPieces.reduce((sum, c) => sum + c.duration, 0);
      const totalDuration = 
        narrationDuration + characterDuration + (scene.audio.bufferTime || 300);
      
      // 章节内时间
      const chapterStart = chapterPointer;
      const chapterEnd = chapterPointer + totalDuration;
      chapterPointer = chapterEnd;
      
      // 全局时间
      const globalStart = globalPointer + chapterStart;
      const globalEnd = globalPointer + chapterEnd;
      
      return {
        ...scene,
        timeline: {
          finalStart: chapterStart,
          finalEnd: chapterEnd,
          globalStart,
          globalEnd,
        },
        duration: totalDuration,
      };
    });
    
    // 章节总时长
    const chapterDuration = chapterPointer;
    
    // 更新全局指针
    globalPointer += chapterDuration;
    
    return {
      ...chapter,
      scenes: scenesWithTimeline,
      audio: {
        ...chapter.audio,
        duration: chapterDuration,
      },
      assets: {
        ...chapter.assets,
        timeline: {
          start: globalPointer - chapterDuration,
          end: globalPointer,
        },
      },
    };
  });
}
```

### 4. 章节视频合并算法

```typescript
// 合并所有章节视频为最终视频
async function mergeChapterVideos(
  chapters: Chapter[],
  options: {
    transition?: 'fade' | 'dissolve' | 'cut';
    outputPath: string;
  }
): Promise<string> {
  const { transition = 'fade', outputPath } = options;
  
  // 过滤已完成的章节
  const completedChapters = chapters.filter(
    c => c.status === 'completed' && c.assets.videoPath
  );
  
  if (completedChapters.length === 0) {
    throw new Error('没有已完成的章节视频');
  }
  
  // 构建 FFmpeg 命令
  const inputFiles = completedChapters
    .map(c => `-i "${c.assets.videoPath}"`)
    .join(' ');
  
  // 构建过渡滤镜
  let filterComplex = '';
  if (transition === 'fade') {
    // 淡入淡出过渡
    filterComplex = buildFadeFilter(completedChapters);
  } else if (transition === 'dissolve') {
    // 溶解过渡
    filterComplex = buildDissolveFilter(completedChapters);
  } else {
    // 直接拼接
    filterComplex = buildConcatFilter(completedChapters.length);
  }
  
  // 执行 FFmpeg 命令
  const command = `ffmpeg ${inputFiles} -filter_complex "${filterComplex}" -c:v libx264 -c:a aac "${outputPath}"`;
  
  await execAsync(command);
  
  return outputPath;
}

function buildConcatFilter(count: number): string {
  return `[0:v][0:a]${Array.from({ length: count - 1 }, (_, i) => 
    `[${i + 1}:v][${i + 1}:a]`
  ).join('')}concat=n=${count}:v=1:a=1[outv][outa]`;
}
```

---

## 技术选型

| 层级 | 技术 | 版本 | 用途 |
|------|------|------|------|
| 前端框架 | Next.js | 15.x | App Router + Server Components |
| 语言 | TypeScript | 5.x | 类型安全 |
| UI 库 | React | 19.x | 组件化开发 |
| 状态管理 | Rematch | latest | Redux 封装 |
| 数据库 | MongoDB | 6.x | 文档存储 |
| ODM | Mongoose | 8.x | 数据建模 |
| AI 编排 | LangChain.js | latest | LLM 调用编排 |
| 状态机 | LangGraph | latest | 复杂工作流 |
| 文生图 | Seedream | 4.0 | 火山引擎 |
| 图生视频 | Seedance | 1.0 Pro Fast | 火山引擎 |
| 语音合成 | TTS | - | 火山引擎 |
| 视频合成 | FFmpeg | 6.x | 音视频处理 |

---

## 目录结构

```
src/
├── app/                    # Next.js App Router
│   ├── api/               # API 路由
│   │   ├── projects/      # 项目管理
│   │   ├── scenes/        # 分镜管理
│   │   ├── generate/      # AI 生成
│   │   └── render/        # 渲染合成
│   ├── project/[id]/      # 项目编辑器
│   └── page.tsx           # 首页
├── components/            # React 组件
│   ├── ui/               # 基础 UI 组件
│   ├── common/           # 通用业务组件
│   └── editor/           # 编辑器组件
├── lib/                   # 核心库
│   ├── db/               # 数据库
│   │   ├── models/       # Mongoose 模型
│   │   └── repositories/ # Repository 层
│   ├── langchain/        # LangChain 配置
│   │   ├── chains/       # LCEL 链
│   │   ├── agents/       # LangGraph Agents
│   │   └── tools/        # 自定义工具
│   ├── volcengine/       # 火山引擎 API
│   └── utils/            # 工具函数
├── hooks/                 # 自定义 Hooks
├── types/                 # TypeScript 类型
└── storage/               # 本地存储 (开发)
    ├── audio/
    ├── images/
    └── videos/
```

---

## 开发原则

1. **数据先行** - 先生成完整的 Golden JSON 数据结构，再异步生成素材。确保数据结构正确后再进行资源密集型操作。

2. **多章节并行解析** - 多章节内容并行解析，提取角色信息后合并去重，建立全局角色库，确保跨章节一致性。

3. **角色一致性优先** - 在生成分镜图片前，先为主要角色生成参考图，后续所有场景生成都注入参考图保持一致。

4. **批量旁白合成** - 使用 TTS 的 `with_timestamp` 参数，每章一次调用生成所有旁白，获取精确时间戳。

5. **旁白主轴** - 画面切换的时间点必须对齐旁白的开始时间点，确保视听同步。

6. **呼吸感** - 每个分镜预留 0ms 的 `buffer_time`，让视频有自然的节奏感。

7. **章节独立处理** - 每个章节独立处理和合成，支持增量更新和断点续传。

---

## API 设计

### 项目管理

```
GET    /api/projects                    # 获取项目列表
POST   /api/projects                    # 创建项目
GET    /api/projects/:id                # 获取项目详情（含所有章节）
PUT    /api/projects/:id                # 更新项目
DELETE /api/projects/:id                # 删除项目
```

### 章节管理（新增）

```
GET    /api/projects/:id/chapters                # 获取项目章节列表
POST   /api/projects/:id/chapters                # 添加章节（支持批量上传）
POST   /api/projects/:id/chapters/upload         # 批量上传章节文件
GET    /api/projects/:id/chapters/:chapterId     # 获取章节详情
PUT    /api/projects/:id/chapters/:chapterId     # 更新章节
DELETE /api/projects/:id/chapters/:chapterId     # 删除章节
PUT    /api/projects/:id/chapters/reorder        # 重排章节顺序
```

### 角色库管理（新增）

```
GET    /api/projects/:id/characters                  # 获取项目角色库
PUT    /api/projects/:id/characters/:charName        # 更新角色信息
POST   /api/projects/:id/characters/:charName/reference  # 上传角色参考图
DELETE /api/projects/:id/characters/:charName/reference/:refId  # 删除参考图
```

### 分镜管理

```
GET    /api/chapters/:chapterId/scenes        # 获取章节分镜列表
POST   /api/chapters/:chapterId/scenes        # 创建分镜
PUT    /api/chapters/:chapterId/scenes/:id    # 更新分镜
DELETE /api/chapters/:chapterId/scenes/:id    # 删除分镜
PUT    /api/chapters/:chapterId/scenes/reorder # 重排分镜顺序
```

### 视频生成

```
POST   /api/generate/parse                    # 解析多章节文案（批量）
POST   /api/generate/characters               # 生成角色参考图
POST   /api/generate/chapter/:chapterId       # 触发单章节视频生成
POST   /api/generate/project/:id              # 触发全项目视频生成
GET    /api/generate/status/:taskId           # 查询生成状态
POST   /api/generate/merge/:projectId         # 合并所有章节视频
```

### 章节处理（新增 - 单章节独立处理）

```
POST   /api/chapters/:id/process              # 启动单章节处理
GET    /api/chapters/:id/status               # 查询章节处理状态
```

**单章节处理流程说明**：

```typescript
// 启动章节处理
POST /api/chapters/chap_123/process
{
  "projectId": "proj_456"
}

// 返回
{
  "success": true,
  "data": {
    "chapterId": "chap_123",
    "status": "processing"
  }
}

// 查询处理状态
GET /api/chapters/chap_123/status

// 返回
{
  "success": true,
  "data": {
    "chapterId": "chap_123",
    "projectId": "proj_456",
    "title": "第1章：弃子",
    "order": 1,
    "status": "processing",        // pending | processing | completed | error
    "totalScenes": 12,
    "processedScenes": 5,
    "progress": 42,                // 百分比
    "error": null,
    "updatedAt": "2026-02-18T..."
  }
}
```

**单章节处理 Agent 流程**：

```
┌─────────────────────────────────────────────────────────────────┐
│                    ChapterAgent 单章节处理                       │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  1. parseChapter                                                │
│     - LangChain 解析章节内容                                     │
│     - 生成分镜结构 (scenes)                                      │
│     - 提取本章新角色                                             │
│                                                                 │
│  2. generateNewCharacterReferences                              │
│     - 为新角色生成视觉特征                                       │
│     - 生成角色参考图 (isPrimary: true)                          │
│     - 合并入全局 characterLibrary                               │
│                                                                 │
│  3. generateNarration                                           │
│     - 批量 TTS 合成旁白                                          │
│     - 获取时间戳映射到各分镜                                     │
│                                                                 │
│  4. processScene (循环)                                          │
│     - 注入角色参考图                                             │
│     - Seedream 生图                                             │
│     - Seedance 生视频                                           │
│                                                                 │
│  5. computeTimeline                                              │
│     - 计算章节内时间轴                                           │
│     - 更新章节状态为 completed                                   │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

### 媒体文件

```
GET    /api/media/:path        # 获取媒体文件
POST   /api/upload             # 上传文件（支持批量）
```

---

## 错误处理

### 错误类型

```typescript
class AppError extends Error {
  constructor(
    message: string,
    public code: string,
    public statusCode: number = 500
  ) {
    super(message);
    this.name = 'AppError';
  }
}

// 错误码定义
enum ErrorCode {
  PROJECT_NOT_FOUND = 'PROJECT_NOT_FOUND',
  INVALID_INPUT = 'INVALID_INPUT',
  GENERATION_FAILED = 'GENERATION_FAILED',
  API_TIMEOUT = 'API_TIMEOUT',
  STORAGE_ERROR = 'STORAGE_ERROR',
}
```

### 重试策略

- API 调用失败: 最多重试 3 次，指数退避
- 视频生成: 支持断点续传，从失败节点恢复

---

## 性能优化

### 1. 并行解析与生成
- 多章节内容并行解析，提取角色信息
- 章节内 TTS 和图像生成可以并行执行

### 2. 增量更新
- 支持单个章节的重新生成，无需重新处理整个项目
- 支持单个分镜的重新生成

### 3. 角色参考图缓存
- 主要角色的参考图一次生成，全项目复用
- 避免每张场景图都重新生成角色外观

### 4. 缓存策略
- 已生成的素材本地缓存
- LLM 响应可选择性缓存
- 角色视觉特征描述缓存

### 5. 队列管理
- 使用 LangGraph 的检查点机制管理长时间运行的任务
- 支持章节级别的断点续传

---

## 部署架构

```
┌─────────────────────────────────────────┐
│              Load Balancer              │
└─────────────────┬───────────────────────┘
                  │
    ┌─────────────┼─────────────┐
    ▼             ▼             ▼
┌────────┐  ┌────────┐  ┌────────┐
│ Node 1 │  │ Node 2 │  │ Node 3 │
└────┬───┘  └────┬───┘  └────┬───┘
     │           │           │
     └───────────┼───────────┘
                 │
     ┌───────────┼───────────┐
     ▼           ▼           ▼
┌─────────┐ ┌─────────┐ ┌─────────┐
│ MongoDB │ │  Redis  │ │ Storage │
└─────────┘ └─────────┘ └─────────┘
```

---

## 安全考虑

1. **API 密钥管理**: 所有密钥通过环境变量注入
2. **输入验证**: 使用 Zod 进行严格的数据验证
3. **速率限制**: 防止 API 滥用
4. **文件访问**: 媒体文件通过 API 代理访问，不直接暴露路径
5. **上传限制**: 批量上传文件数量和大小限制

---

## 监控与日志

```typescript
// 结构化日志
logger.info('Multi-chapter generation started', {
  projectId,
  chapterCount: chapters.length,
  characterCount: characterLibrary.length,
  timestamp: Date.now()
});

// 章节处理日志
logger.info('Chapter processing', {
  projectId,
  chapterId,
  chapterOrder,
  sceneCount: scenes.length,
  duration: chapterDuration,
});

// 角色一致性日志
logger.info('Character reference generated', {
  projectId,
  characterName,
  referenceImageId,
  seed,
});

// 关键指标
metrics.track('generation_duration', duration, { type: 'multi_chapter' });
metrics.track('api_latency', latency, { service: 'volcengine' });
metrics.track('character_consistency', similarity, { character: charName });
```

---

## 未来规划

### 已完成 ✅
- [x] 多章节上传与解析
- [x] 角色库跨章节共享
- [x] 人物风格一致性（参考图系统）
- [x] 章节视频合并

### 规划中 📋
- [ ] 支持更多 LLM 提供商
- [ ] 云存储集成 (OSS/S3)
- [ ] 用户认证系统
- [ ] 实时协作编辑
- [ ] 移动端适配
- [ ] 批量处理队列
- [ ] 角色外观智能优化（用户反馈学习）
- [ ] 多语言支持
