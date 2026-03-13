> **版本**: 1.1.0  
> **最后更新**: 2026-03-02
> **状态**: 📘 核心集成文档

---

## 📋 目录

- [1. API 概览](#1-api-概览)
- [2. 文生图 (Seedream 4.0)](#2-文生图-seedream-40)
- [3. 图生图 (Seedream 4.0)](#3-图生图-seedream-40)
- [4. 图生视频 (Seedance 1.0)](#4-图生视频-seedance-10)
- [5. 语音合成 (TTS)](#5-语音合成-tts)
- [6. 批量 TTS](#6-批量-tts)
- [7. 错误处理](#7-错误处理)
- [8. 最佳实践](#8-最佳实践)

---

## 1. API 概览

### 1.1 服务清单

| 服务 | API | 用途 | 调用频率 |
|------|-----|------|----------|
| **LLM** | 火山方舟 ARK | 文案解析 | 低频 |
| **文生图** | Seedream 4.0 | 角色参考图、环境参考图 | 中频 |
| **图生图** | Seedream 4.0 | 分镜场景图 | 高频 |
| **图生视频** | Seedance 1.0 Pro Fast | 动态视频生成 | 高频 |
| **TTS** | 火山引擎 TTS | 旁白、角色配音 | 中频 |

### 1.2 目录结构 (实际实现)

> **版本**: 1.0.0  
> **最后更新**: 2026-03-02
> **状态**: 📘 核心集成文档

---

## 📋 目录

- [1. API 概览](#1-api-概览)
- [2. 文生图 (Seedream 4.0)](#2-文生图-seedream-40)
- [3. 图生图 (Seedream 4.0)](#3-图生图-seedream-40)
- [4. 图生视频 (Seedance 1.0)](#4-图生视频-seedance-10)
- [5. 语音合成 (TTS)](#5-语音合成-tts)
- [6. 批量 TTS](#6-批量-tts)
- [7. 错误处理](#7-错误处理)
- [8. 最佳实践](#8-最佳实践)

---

## 1. API 概览

### 1.1 服务列表

| 服务 | API | 用途 | 调用频率 |
|------|-----|------|---------|
| **LLM** | 火山方舟 ARK | 文案解析 | 低频 |
| **文生图** | Seedream 4.0 | 角色参考图、环境参考图 | 中频 |
| **图生图** | Seedream 4.0 | 分镜场景图 | 高频 |
| **图生视频** | Seedance 1.0 Pro Fast | 动态视频生成 | 高频 |
| **TTS** | 火山引擎 TTS | 旁白、角色配音 | 中频 |

### 1.2 环境变量

```bash
# .env.local
VOLCENGINE_TTS_API_KEY=your_tts_api_key
VOLCENGINE_TTS_APP_ID=your_app_id
ARK_API_KEY=your_ark_api_key
ARK_MODEL_ID=ep-xxxx-xxxx  # DeepSeek V3.2 接入点
```

### 1.3 目录结构

```
src/lib/volcengine/
├── client.ts                 # HTTP 客户端
├── image.ts                  # 文生图/图生图 API
├── video.ts                  # 图生视频 API
├── tts.ts                    # TTS API
├── batch-tts.ts              # 批量 TTS
├── audio/
│   └── index.ts              # 音频处理工具
├── audio-utils.ts            # 音频辅助函数
├── v3-parser.ts              # V3 响应解析
├── prompts/
│   ├── image.ts              # 图片提示词模板
│   ├── videoPrompt.ts        # 视频提示词模板
│   └── structuredImagePrompt.ts  # 结构化图片提示词
└── utils/
    └── retry.ts              # 重试工具
```

---

## 2. 文生图 (Seedream 4.0)

### 2.1 基础调用

```typescript
// src/lib/volcengine/image.ts
import axios from 'axios';
import type { VolcengineConfig } from './client';

export interface GenerateImageOptions {
  prompt: string;
  size?: '512' | '768' | '1024' | '2K';
  num_inference_steps?: number;
  seed?: number;
}

/**
 * 文生图 API
 */
export async function generateImage(
  options: GenerateImageOptions,
  config: VolcengineConfig
): Promise<{ imageUrl: string; seed?: number }> {
  const {
    prompt,
    size = '2K',
    num_inference_steps = 30,
    seed,
  } = options;

  const response = await axios.post(
    `${config.endpoint}/image/generate`,
    {
      model: 'doubao-seedream-4-0-250828',
      prompt,
      size,
      num_inference_steps,
      seed,
    },
    {
      headers: {
        'Authorization': `Bearer ${config.apiKey}`,
        'Content-Type': 'application/json',
      },
      timeout: 30000,  // 30 秒超时
    }
  );

  return {
    imageUrl: response.data.image_url,
    seed: response.data.seed,
  };
}
```

### 2.2 使用示例

```typescript
// 生成角色参考图
import { generateImage } from '@/lib/volcengine/image';

const config = {
  apiKey: process.env.VOLCENGINE_TTS_API_KEY!,
  endpoint: 'https://ark.cn-beijing.volces.com',
};

const result = await generateImage(
  {
    prompt: '黑发少年，剑眉，眼神坚毅，身穿青云宗弟子服，正面对着镜头',
    size: '2K',
    num_inference_steps: 30,
    seed: 12345,
  },
  config
);

console.log('图片 URL:', result.imageUrl);
console.log('种子:', result.seed);  // 用于复现相同风格
```

---

## 3. 图生图 (Seedream 4.0)

### 3.1 基础调用

```typescript
// src/lib/volcengine/image.ts
export interface GenerateImageWithReferenceOptions extends GenerateImageOptions {
  image: string[];               // 参考图 URL 数组（最多 3 张）
  image_weight?: number[];       // 参考图权重数组（0-1）
  mode?: 'img2img' | 'inpainting';
}

/**
 * 图生图 API
 */
export async function generateImageWithReference(
  options: GenerateImageWithReferenceOptions,
  config: VolcengineConfig
): Promise<{ imageUrl: string }> {
  const {
    prompt,
    image,
    image_weight,
    size = '2K',
    num_inference_steps = 30,
    mode = 'img2img',
  } = options;

  if (image.length === 0) {
    throw new Error('至少需要一张参考图');
  }

  if (image.length > 3) {
    throw new Error('最多支持 3 张参考图');
  }

  const response = await axios.post(
    `${config.endpoint}/image/img2img`,
    {
      model: 'doubao-seedream-4-0-250828',
      prompt,
      image,
      image_weight: image_weight || image.map(() => 0.8),
      mode,
      size,
      num_inference_steps,
    },
    {
      headers: {
        'Authorization': `Bearer ${config.apiKey}`,
      },
      timeout: 30000,
    }
  );

  return {
    imageUrl: response.data.image_url,
  };
}
```

### 3.2 分镜场景图生成

```typescript
// 使用角色参考图和环境参考图生成场景图
async function generateSceneImage(
  scene: Scene,
  project: Project,
  config: VolcengineConfig
): Promise<string> {
  const referenceImages: string[] = [];
  const weights: number[] = [];

  // 1. 添加角色参考图
  for (const charRef of scene.characters || []) {
    const character = project.characterLibrary.find(c => c.name === charRef.name);
    if (character?.visual.referenceImages?.length > 0) {
      const primaryRef = character.visual.referenceImages.find(r => r.isPrimary);
      if (primaryRef) {
        referenceImages.push(primaryRef.url);
        weights.push(0.8);  // 角色权重较高
      }
    }
  }

  // 2. 添加环境参考图
  if (scene.environmentId) {
    const environment = project.sceneEnvironmentLibrary.find(
      e => e.id === scene.environmentId
    );
    if (environment?.imageUrl) {
      referenceImages.push(environment.imageUrl);
      weights.push(0.6);  // 环境权重适中
    }
  }

  // 3. 构建 prompt
  const prompt = buildScenePrompt(scene, project.settings.artStyle);

  // 4. 调用图生图 API
  const { imageUrl } = await generateImageWithReference(
    {
      prompt,
      image: referenceImages,
      image_weight: weights,
      size: '2K',
    },
    config
  );

  return imageUrl;
}
```

---

## 4. 图生视频 (Seedance 1.0)

### 4.1 基础调用

```typescript
// src/lib/volcengine/video.ts
export interface GenerateVideoOptions {
  image_url: string;
  motion_bucket_id?: number;
  num_frames?: number;
  fps?: number;
}

/**
 * 图生视频 API
 */
export async function generateVideo(
  options: GenerateVideoOptions,
  config: VolcengineConfig
): Promise<string> {
  const {
    image_url,
    motion_bucket_id = 0,
    num_frames = 60,  // 2 秒 @ 30fps
    fps = 30,
  } = options;

  const response = await axios.post(
    `${config.endpoint}/video/generate`,
    {
      model: 'doubao-seedance-1-0-pro',
      image_url,
      motion_bucket_id,
      num_frames,
      fps,
    },
    {
      headers: {
        'Authorization': `Bearer ${config.apiKey}`,
      },
      timeout: 60000,  // 60 秒超时
    }
  );

  return response.data.video_url;
}

/**
 * 动作类型 -> motion_bucket_id 映射
 */
export function getMotionBucketId(motionType: string): number {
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

### 4.2 使用示例

```typescript
import { generateVideo, getMotionBucketId } from '@/lib/volcengine/video';

// 生成场景视频
const videoUrl = await generateVideo(
  {
    image_url: 'https://.../scene_image.jpg',
    motion_bucket_id: getMotionBucketId('zoom_in'),
    num_frames: 60,
    fps: 30,
  },
  config
);

console.log('视频 URL:', videoUrl);
```

---

## 5. 语音合成 (TTS)

### 5.1 基础调用

```typescript
// src/lib/volcengine/tts.ts
import axios from 'axios';
import { promises as fs } from 'fs';
import path from 'path';
import { randomUUID } from 'crypto';

export interface TTSOptions {
  text: string;
  voice_type: string;
  speed?: number;
  pitch?: number;
  volume?: number;
}

/**
 * TTS API 调用
 */
export async function synthesizeTTS(
  options: TTSOptions,
  config: VolcengineConfig
): Promise<{ audioUrl: string; audioPath: string }> {
  const {
    text,
    voice_type,
    speed = 1.0,
    pitch = 1.0,
    volume = 1.0,
  } = options;

  const response = await axios.post(
    `${config.endpoint}/tts/synthesis`,
    {
      voice_type,
      text,
      speed,
      pitch,
      volume,
      output_format: 'mp3',
    },
    {
      headers: {
        'Authorization': `Bearer ${config.apiKey}`,
        'Content-Type': 'application/json',
      },
      responseType: 'arraybuffer',
      timeout: 30000,
    }
  );

  // 保存音频文件
  const audioId = randomUUID();
  const audioPath = path.join(process.cwd(), 'storage', 'audio', `${audioId}.mp3`);
  await fs.mkdir(path.dirname(audioPath), { recursive: true });
  await fs.writeFile(audioPath, response.data);

  return {
    audioUrl: `/storage/audio/${audioId}.mp3`,
    audioPath,
  };
}
```

### 5.2 使用示例

```typescript
import { synthesizeTTS } from '@/lib/volcengine/tts';

// 合成旁白
const result = await synthesizeTTS(
  {
    text: '清晨，阳光洒在青云宗的广场上。',
    voice_type: 'BV001_streaming',  // 温柔女声
    speed: 1.0,
  },
  config
);

console.log('音频文件:', result.audioPath);
```

---

## 6. 批量 TTS

### 6.1 带时间戳的批量合成

```typescript
// src/lib/volcengine/batch-tts.ts
export interface BatchTTSWithTimestampOptions {
  texts: string[];  // 旁白文本数组
  voice_type: string;
  speed?: number;
  pitch?: number;
}

export interface Timestamp {
  text: string;
  start_time: number;  // 毫秒
  end_time: number;    // 毫秒
}

export interface BatchTTSWithTimestampResult {
  audioUrl: string;
  audioPath: string;
  timestamps: Timestamp[];
  totalDuration: number;
}

/**
 * 批量 TTS（带时间戳）
 *
 * 关键优化：使用 with_timestamp=true 一次性生成所有旁白
 */
export async function batchTTSWithTimestamp(
  options: BatchTTSWithTimestampOptions,
  config: VolcengineConfig
): Promise<BatchTTSWithTimestampResult> {
  const { texts, voice_type, speed = 1.0, pitch = 1.0 } = options;

  if (texts.length === 0) {
    throw new Error('旁白文本不能为空');
  }

  // 拼接所有文本（用换行符分隔）
  const combinedText = texts.join('\n\n');

  const response = await axios.post(
    `${config.endpoint}/tts/synthesis`,
    {
      voice_type,
      text: combinedText,
      speed,
      pitch,
      output_format: 'mp3',
      with_timestamp: true,  // 关键：返回时间戳
    },
    {
      headers: {
        'Authorization': `Bearer ${config.apiKey}`,
      },
      responseType: 'arraybuffer',
      timeout: 60000,
    }
  );

  // 保存音频文件
  const audioId = randomUUID();
  const audioPath = path.join(process.cwd(), 'storage', 'audio', `${audioId}.mp3`);
  await fs.mkdir(path.dirname(audioPath), { recursive: true });
  await fs.writeFile(audioPath, response.data);

  // 解析时间戳（从响应头或额外 API 获取）
  const timestamps: Timestamp[] = await getTimestamps(audioId, config);

  // 计算总时长
  const totalDuration = timestamps[timestamps.length - 1]?.end_time ?? 0;

  return {
    audioUrl: `/storage/audio/${audioId}.mp3`,
    audioPath,
    timestamps,
    totalDuration,
  };
}

/**
 * 获取时间戳（假设有额外 API）
 */
async function getTimestamps(
  audioId: string,
  config: VolcengineConfig
): Promise<Timestamp[]> {
  // 实际实现可能需要调用单独的时间戳获取 API
  // 这里返回示例数据
  return [
    { text: '文本1', start_time: 0, end_time: 3500 },
    { text: '文本2', start_time: 3500, end_time: 8500 },
  ];
}
```

### 6.2 使用批量 TTS

```typescript
import { batchTTSWithTimestamp } from '@/lib/volcengine/batch-tts';

// 批量合成所有分镜的旁白
const scenes = chapter.scenes;
const narrations = scenes.map(scene => scene.narration);

const result = await batchTTSWithTimestamp(
  {
    texts: narrations,
    voice_type: 'BV001_streaming',
    speed: 1.0,
  },
  config
);

console.log('音频文件:', result.audioPath);
console.log('时间戳:', result.timestamps);

// 根据时间戳更新分镜数据
scenes.forEach((scene, index) => {
  const timestamp = result.timestamps[index];
  scene.audio.narrationRange = [timestamp.start_time, timestamp.end_time];
});
```

---

## 7. 错误处理

### 7.1 重试机制

```typescript
// src/lib/volcengine/utils/retry.ts
export interface RetryOptions {
  maxRetries?: number;
  delay?: number;
  onRetry?: (error: Error, attempt: number) => void;
}

export async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  options: RetryOptions = {}
): Promise<T> {
  const { maxRetries = 3, delay = 1000, onRetry } = options;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      if (attempt === maxRetries) {
        throw error;
      }

      // 指数退避
      const backoffDelay = delay * Math.pow(2, attempt - 1);
      
      if (onRetry) {
        onRetry(error as Error, attempt);
      }

      console.log(`重试 ${attempt}/${maxRetries}，等待 ${backoffDelay}ms...`);
      await new Promise(resolve => setTimeout(resolve, backoffDelay));
    }
  }

  throw new Error('重试次数耗尽');
}
```

### 7.2 统一错误处理

```typescript
// src/lib/volcengine/client.ts
export class VolcengineError extends Error {
  constructor(
    message: string,
    public statusCode?: number,
    public code?: string
  ) {
    super(message);
    this.name = 'VolcengineError';
  }
}

export function isVolcengineError(error: unknown): error is VolcengineError {
  return error instanceof VolcengineError;
}

// 使用示例
import { retryWithBackoff } from './utils/retry';

const result = await retryWithBackoff(
  () => generateImage(options, config),
  {
    maxRetries: 3,
    delay: 1000,
    onRetry: (error, attempt) => {
      console.error(`生图失败，第 ${attempt} 次重试:`, error.message);
    },
  }
);
```

---

## 8. 最佳实践

### 8.1 提示词优化

```typescript
// ✅ 好的提示词：详细、具体、包含风格修饰
const prompt = `
顾玄背对镜头，身穿青云宗弟子服，青色长袍在风中微微飘动。
他缓缓走向演武场中央，步伐沉稳，如同一座移动的山岳。
阳光从云层中洒下，在他身后形成光晕，营造出英雄登场的感觉。

风格修饰：日系动漫，高清细节，电影级光影，玄幻氛围。
`;

// ❌ 不好的提示词：模糊、缺乏细节
const prompt = '一个人演武场的背影';
```

### 8.2 参考图使用

```typescript
// ✅ 好的参考图策略
const referenceImages = [
  {
    url: character.primaryReferenceImageUrl,
    weight: 0.8,  // 角色权重高，确保一致性
  },
  {
    url: environment.referenceImageUrl,
    weight: 0.6,  // 环境权重适中
  },
];

// ❌ 错误：参考图过多或权重不当
const referenceImages = [
  { url: '...', weight: 0.1 },
  { url: '...', weight: 0.1 },
  { url: '...', weight: 0.1 },
  { url: '...', weight: 0.1 },
  // 权重过低，参考图不起作用
];
```

### 8.3 性能优化

```typescript
// 1. 并行生成（适用于独立任务）
const [characterImages, environmentImages] = await Promise.all([
  Promise.all(characterList.map(c => generateCharacterImage(c))),
  Promise.all(environmentList.map(e => generateEnvironmentImage(e))),
]);

// 2. 批量 TTS 减少调用次数
// ❌ 不好：每个分镜单独调用
for (const scene of scenes) {
  await synthesizeTTS({ text: scene.narration, ... });
}

// ✅ 好：批量调用
await batchTTSWithTimestamp({
  texts: scenes.map(s => s.narration),
  ...
});

// 3. 缓存参考图
const refImageCache = new Map<string, string>();

async function getCachedReferenceImage(characterId: string): Promise<string> {
  if (refImageCache.has(characterId)) {
    return refImageCache.get(characterId)!;
  }

  const imageUrl = await generateCharacterReferenceImage(characterId);
  refImageCache.set(characterId, imageUrl);
  return imageUrl;
}
```

---

## 📝 API 参数速查表

### 文生图 (Seedream 4.0)

| 参数 | 类型 | 说明 | 默认值 |
|------|------|------|--------|
| `model` | string | 模型 ID | `doubao-seedream-4-0-250828` |
| `prompt` | string | 提示词 | 必填 |
| `size` | string | 图片尺寸 | `2K` |
| `num_inference_steps` | number | 推理步数 | `30` |
| `seed` | number | 随机种子 | 随机 |

### 图生图 (Seedream 4.0)

| 参数 | 类型 | 说明 | 默认值 |
|------|------|------|--------|
| `image` | string[] | 参考图 URL | 必填，最多 3 张 |
| `image_weight` | number[] | 参考图权重 | `[0.8, ...]` |
| `mode` | string | 模式 | `img2img` |

### 图生视频 (Seedance 1.0)

| 参数 | 类型 | 说明 | 默认值 |
|------|------|------|--------|
| `model` | string | 模型 ID | `doubao-seedance-1-0-pro` |
| `image_url` | string | 输入图片 URL | 必填 |
| `motion_bucket_id` | number | 动作类型 | `0` (static) |
| `num_frames` | number | 帧数 | `60` (2秒@30fps) |
| `fps` | number | 帧率 | `30` |

### TTS 语音合成

| 参数 | 类型 | 说明 | 默认值 |
|------|------|------|--------|
| `voice_type` | string | 音色 ID | 必填 |
| `text` | string | 文本 | 必填 |
| `speed` | number | 语速 | `1.0` |
| `pitch` | number | 音高 | `1.0` |
| `volume` | number | 音量 | `1.0` |
| `with_timestamp` | boolean | 返回时间戳 | `false` |

---

## 📝 更新记录

| 版本 | 日期 | 修改内容 | 作者 |
|------|------|---------|------|
| 1.0.0 | 2026-03-02 | 初始版本 | PasAI Team |

---

**提示**: 开发时请参考 `src/lib/volcengine/` 目录下的实际实现代码。
