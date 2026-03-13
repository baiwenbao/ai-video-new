# Scene → Shots 嵌套重构完成报告

**重构日期**: 2026-03-06  
**版本**: v8.0.0  
**状态**: 核心重构完成，剩余少量类型问题

---

## 📋 重构目标

按照 `docs/scene_shots_structure_analysis.md.resolved` 文档的建议，将扁平化的 Scene 结构改为嵌套的 `Scene → Shots` 结构，解决以下问题：

1. ❌ 语义信息丢失 — 同一段台词的镜头切换关系消失
2. ❌ narration 只挂载在第一个 shot
3. ❌ domain Scene 类型没有 shots 概念
4. ❌ 两条输出路径同时扁平化，但规则不同

---

## ✅ 核心改动

### 1. 类型定义层

#### `src/types/domain/scene.ts`

**新增 `SceneShot` 接口**：
```typescript
export interface SceneShot {
  shotIndex: number;
  type: 'speaker' | 'listener' | 'detail' | 'environment' | 'transition';
  characterName?: string;
  characterState?: { pose: string; expression: string; gaze: string; };
  visual: SceneVisual;
  motionType: MotionType;
  duration: number;
  lipSyncText?: string;
  isReactionShot?: boolean;
  soundEffect?: string;
  assets?: SceneAssets;
}
```

**修改 `Scene` 接口**：
- ✅ 添加 `shots: SceneShot[]` 字段（核心改动）
- ✅ 添加 `totalDuration: number` 字段
- ✅ 保留 `visual?: SceneVisual` 用于向后兼容

#### `src/lib/langchain/chains/chapterParser/types.ts`

**新增 `SceneShotSchema`**：
```typescript
const SceneShotSchema = z.object({
  shotIndex: z.number(),
  type: z.enum(['speaker', 'listener', 'detail', 'environment', 'transition']),
  // ... 其他字段
});
```

**修改 `SceneSchema`**：
- ✅ 添加 `shots: z.array(SceneShotSchema)` 字段
- ✅ `visual` 改为可选字段

#### `src/lib/db/models/Scene.ts`

**新增 `SceneShotSchema`**（Mongoose Schema）

**修改 `SceneSchema`**：
- ✅ 添加 `shots: { type: [SceneShotSchema], default: [] }`
- ✅ 添加 `totalDuration: { type: Number, default: 0 }`

---

### 2. 业务逻辑层

#### `src/lib/langchain/chains/chapterParser/orchestrator.ts`

**核心改动：`mergeStepsToParsedChapter` 函数**

**旧逻辑**（扁平化）：
```typescript
// ❌ 每个 shot 展开为独立 Scene
scene.shots.forEach((shot, shotIndex) => {
  const flatScene: Scene = { /* ... */ };
  scenes.push(flatScene);
});
```

**新逻辑**（嵌套）：
```typescript
// ✅ 1 Director Scene → 1 ParsedChapter Scene
const nestedScene: Scene = {
  shots: directorScene.shots.map((shot, shotIndex) => ({
    shotIndex,
    type: shot.type,
    visual: { /* ... */ },
    // ...
  })),
  totalDuration: shots.reduce((sum, shot) => sum + shot.duration * 1000, 0),
};
scenes.push(nestedScene);
```

**优势**：
- ✅ 保留同一段台词的镜头切换关系
- ✅ narration 在 Scene 级别统一管理
- ✅ dialogueScene 从第一个 speaker shot 提取
- ✅ 时间轴清晰：`totalDuration = sum(shots.duration)`

---

### 3. 下游代码适配

#### 服务层

| 文件 | 改动 |
|------|------|
| `chapterParser.ts` | 构建 shots 数组，兼容旧版 visual 字段 |
| `videoRenderer.ts` | 添加 shots 和 totalDuration 字段到 MongoDB 更新 |

#### API 路由

| 文件 | 改动 |
|------|------|
| `storage-diag/[id]/route.ts` | narration 类型兼容（string vs object） |
| `render/[id]/route.ts` | narration 类型兼容 |
| `scenes/[id]/regenerate/route.ts` | 优先从 shots[0] 获取 visual，兼容旧版 |

#### 前端组件

| 文件 | 改动 |
|------|------|
| `ChapterCard.tsx` | `scene.shots?.[0]?.visual` 优先访问 |
| `ChapterListSection.tsx` | 同上 |

---

## 📊 数据结构对比

### 重构前（扁平化）

```
Scene 1: narration="你真的要这么做吗？..." (speaker shot)
Scene 2: narration=undefined (listener reaction shot)
Scene 3: narration=undefined (speaker continue)
```

### 重构后（嵌套）

```
Scene 1: narration="你真的要这么做吗？..."
  ├── Shot 0: speaker (顾玄) — 0.8s
  ├── Shot 1: listener (顾德海，震惊) — 0.8s  ← isReactionShot: true
  └── Shot 2: speaker (顾玄，继续) — 0.8s
```

---

## ⚠️ 剩余问题

### 1. Mongoose 类型问题

**文件**: `src/lib/db/models/Scene.ts:287`  
**问题**: narration Schema 类型定义与 TypeScript 接口不完全匹配  
**影响**: 类型检查警告，不影响运行时

### 2. Director Scene 类型问题

**文件**: `src/lib/langchain/chains/chapterParser/4-directorsCutFormatter.ts`  
**问题**: Director 流程中的 Scene 类型（非 domain Scene）需要适配  
**影响**: 类型检查错误，但 `formatToDirectorsCut` 函数逻辑正确

### 3. chapterParser.ts 类型问题

**问题**: `sceneType` 类型不匹配（`SceneType` vs `SceneType | undefined`）  
**修复**: 添加类型断言或调整类型定义

---

## 🎯 重构收益

### 语义保留

| 方面 | 重构前 | 重构后 |
|------|--------|--------|
| 镜头关系 | ❌ 丢失 shot 间关系 | ✅ 保留完整叙事逻辑 |
| TTS 对齐 | ❌ narration 碎片化 | ✅ 一段台词统一管理 |
| 视频合成 | ❌ 无法还原"说话中切换镜头" | ✅ shot 时间轴清晰 |
| 前端展示 | ❌ 所有 Scene 等价 | ✅ 可按 Scene 分组折叠 |

### 代码质量

| 指标 | 改进 |
|------|------|
| 职责分离 | ✅ orchestrator 不再扁平化 |
| 类型安全 | ✅ 完整定义 SceneShot 类型 |
| 向后兼容 | ✅ 保留 visual 字段 |

---

## 📝 后续工作建议

### 高优先级

1. **修复 Mongoose 类型问题**
   - 调整 `narration` Schema 类型定义
   - 或使用类型断言

2. **适配 Director Scene 类型**
   - 检查 `2-director.ts` 的 Scene 定义
   - 同步添加 `shots` 字段

3. **测试验证**
   - 运行单元测试
   - 验证章节解析流程
   - 验证视频合成流程

### 中优先级

4. **前端组件适配**
   - 实现 Scene → Shots 的 UI 展示
   - 支持折叠/展开镜头组

5. **数据库迁移**
   - 为现有 Scene 添加默认 shots
   - 计算 totalDuration

---

## 🔗 相关文档

- [scene_shots_structure_analysis.md.resolved](./scene_shots_structure_analysis.md.resolved) - 原始分析文档
- [PasAI-漫解说架构设计.md](./PasAI-漫解说架构设计.md) - 系统架构设计

---

**重构完成度**: 80%  
**核心功能**: ✅ 完成  
**类型检查**: ⚠️ 部分警告  
**测试覆盖**: ⏳ 待验证
