# Next.js Skills 补充规范

> **版本**: 1.0.0  
> **最后更新**: 2026-02-26  
> **适用范围**: Qwen Code Skills 加载规范

---

## 📋 目录

- [1. Skills 机制简介](#1-skills 机制简介)
- [2. 项目 Skills 列表](#2-项目-skills 列表)
- [3. Skills 加载规范](#3-skills 加载规范)
- [4. Skills 使用示例](#4-skills 使用示例)
- [5. 常见问题](#5-常见问题)

---

## 1. Skills 机制简介

### 1.1 什么是 Skills?

Skills 是 Qwen Code 的**知识库扩展机制**，通过加载项目特定的文档、规范、模板，让 AI 更好地理解项目上下文，生成符合项目规范的代码。

### 1.2 Skills 工作原理

```
用户任务
    ↓
task() 工具调用
    ├─ load_skills: ['nextjs-api', 'nextjs-common']
    └─ prompt: "实现功能..."
    ↓
Qwen Code 读取 skills 文档
    ↓
AI 根据 skills 规范生成代码
    ↓
符合项目规范的代码
```

### 1.3 为什么需要 Skills?

| 问题 | 没有 Skills | 使用 Skills |
|------|------------|------------|
| **规范一致性** | AI 可能违反项目规范 | 严格遵循规范 |
| **代码风格** | 风格不统一 | 与现有代码一致 |
| **架构理解** | 不理解项目架构 | 理解分层、模式 |
| **API 使用** | 可能用错 API | 正确使用项目 API |

---

## 2. 项目 Skills 列表

### 2.1 核心 Skills

| Skill 名称 | 文件路径 | 用途 | 必选场景 |
|-----------|---------|------|---------|
| `nextjs-common` | `.qwen/skills/nextjs-common.md` | 通用规范、项目配置 | **所有任务** |
| `nextjs-api` | `.qwen/skills/nextjs-api.md` | API 路由开发规范 | API 路由开发 |
| `nextjs-component` | `.qwen/skills/nextjs-component.md` | React 组件开发规范 | 组件开发 |
| `mongodb-repo` | `.qwen/skills/mongodb-repo.md` | MongoDB + Repository 模式 | 数据库操作 |
| `rematch-model` | `.qwen/skills/rematch-model.md` | Rematch 状态管理 | Model 开发 |
| `langchain-agent` | `.qwen/skills/langchain-agent.md` | LangGraph Agent 开发 | AI 编排 |

### 2.2 辅助 Skills

| Skill 名称 | 文件路径 | 用途 |
|-----------|---------|------|
| `testing-e2e` | `.qwen/skills/testing-e2e.md` | Playwright E2E 测试 |
| `testing-unit` | `.qwen/skills/testing-unit.md` | Vitest 单元测试 |
| `volcengine-api` | `.qwen/skills/volcengine-api.md` | 火山引擎 API 集成 |
| `ffmpeg-video` | `.qwen/skills/ffmpeg-video.md` | FFmpeg 视频处理 |

---

## 3. Skills 加载规范

### 3.1 强制加载规则

**任何代码修改任务，必须加载对应的 skills：**

```typescript
// ✅ 正确：API 路由开发
task(
  load_skills: ['nextjs-api', 'nextjs-common'],
  prompt: "实现 GET /api/projects 接口"
)

// ✅ 正确：组件开发
task(
  load_skills: ['nextjs-component', 'nextjs-common'],
  prompt: "创建 ProjectCard 组件"
)

// ✅ 正确：数据库操作
task(
  load_skills: ['mongodb-repo', 'nextjs-common'],
  prompt: "创建 Project Repository"
)

// ✅ 正确：Rematch Model
task(
  load_skills: ['rematch-model', 'nextjs-common'],
  prompt: "创建 project model"
)

// ✅ 正确：LangGraph Agent
task(
  load_skills: ['langchain-agent', 'nextjs-common'],
  prompt: "创建文案解析 Agent"
)

// ✅ 正确：全栈功能（多个 skills）
task(
  load_skills: ['nextjs-api', 'mongodb-repo', 'rematch-model', 'nextjs-common'],
  prompt: "实现项目 CRUD 完整功能"
)
```

### 3.2 禁止行为

```typescript
// ❌ 错误：没有加载 skills
task(
  load_skills: [],  // 错误！
  prompt: "实现功能..."
)

// ❌ 错误：只加载部分 skills
task(
  load_skills: ['nextjs-api'],  // 缺少 nextjs-common
  prompt: "实现 API..."
)

// ❌ 错误：直接编辑，不使用 task
// （绕过 skills 机制，可能违反规范）
```

### 3.3 Skills 选择决策树

```
任务类型判断
    ↓
是否需要 API 路由？
    ├─ 是 → 加载 ['nextjs-api', 'nextjs-common']
    └─ 否 → 继续判断
            ↓
是否需要 React 组件？
    ├─ 是 → 加载 ['nextjs-component', 'nextjs-common']
    └─ 否 → 继续判断
            ↓
是否需要数据库操作？
    ├─ 是 → 加载 ['mongodb-repo', 'nextjs-common']
    └─ 否 → 继续判断
            ↓
是否需要 Rematch Model？
    ├─ 是 → 加载 ['rematch-model', 'nextjs-common']
    └─ 否 → 继续判断
            ↓
是否需要 LangGraph?
    ├─ 是 → 加载 ['langchain-agent', 'nextjs-common']
    └─ 否 → 加载 ['nextjs-common'] (默认)
```

---

## 4. Skills 使用示例

### 4.1 API 路由开发

**任务**: 创建项目列表 API

```typescript
task(
  subagent_type: 'deep',
  load_skills: ['nextjs-api', 'nextjs-common'],
  prompt: `
1. TASK: 创建项目列表 API 路由
2. EXPECTED OUTCOME:
   - GET /api/projects
   - 返回 ApiResponse<Project[]>
   - 支持分页：?page=1&limit=10
3. REQUIRED TOOLS:
   - projectRepository
   - ApiResponse 类型
4. MUST DO:
   - 使用 projectRepository.findAll()
   - 返回 ApiResponse 格式
   - 添加错误处理
5. MUST NOT DO:
   - 直接使用 Project Model
   - 返回非 ApiResponse 格式
6. CONTEXT:
   - 参考 src/app/api/projects/route.ts
   - Repository 在 src/lib/db/repositories/
`
)
```

### 4.2 React 组件开发

**任务**: 创建项目卡片组件

```typescript
task(
  subagent_type: 'deep',
  load_skills: ['nextjs-component', 'nextjs-common'],
  prompt: `
1. TASK: 创建 ProjectCard 组件
2. EXPECTED OUTCOME:
   - 展示项目基本信息（名称、描述、章节数）
   - 支持点击跳转到项目详情页
   - 支持删除操作（带确认）
3. REQUIRED TOOLS:
   - Project 类型
   - useRouter (next/navigation)
   - useProjectHandlers hook
4. MUST DO:
   - 使用 Tailwind CSS 样式
   - 添加 loading 状态
   - 删除前显示确认对话框
5. MUST NOT DO:
   - 直接调用 API（使用 hook）
   - 内联样式
6. CONTEXT:
   - 参考 src/components/home/ProjectCard.tsx
   - 样式参考 Tailwind UI
`
)
```

### 4.3 MongoDB Repository 开发

**任务**: 创建章节 Repository

```typescript
task(
  subagent_type: 'deep',
  load_skills: ['mongodb-repo', 'nextjs-common'],
  prompt: `
1. TASK: 创建 ChapterRepository
2. EXPECTED OUTCOME:
   - ChapterRepository 类
   - 方法：findById, findByProject, create, update, delete
3. REQUIRED TOOLS:
   - Chapter Model
   - Repository 基类
4. MUST DO:
   - 继承 BaseRepository
   - 使用泛型 Chapter
   - 添加类型定义
5. MUST NOT DO:
   - 直接使用 Chapter.find()
   - 跳过错误处理
6. CONTEXT:
   - 参考 src/lib/db/repositories/projectRepository.ts
   - Repository 模式规范
`
)
```

### 4.4 Rematch Model 开发

**任务**: 创建章节状态管理

```typescript
task(
  subagent_type: 'deep',
  load_skills: ['rematch-model', 'nextjs-common'],
  prompt: `
1. TASK: 创建 chapter model
2. EXPECTED OUTCOME:
   - ChapterState 接口
   - reducers: setCurrent, setList, setLoading, setError
   - effects: fetchChapter, updateChapter, deleteChapter
3. REQUIRED TOOLS:
   - createModel
   - RootModel 类型
   - chapterApi
4. MUST DO:
   - 使用 TypeScript 严格类型
   - effects 中添加 try-catch-finally
   - 调用 dispatch.ui.showToast
5. MUST NOT DO:
   - 直接修改 state
   - 跳过错误处理
   - 忘记设置 loading 状态
6. CONTEXT:
   - 参考 src/lib/rematch/models/project.ts
   - Rematch 规范文档
`
)
```

### 4.5 LangGraph Agent 开发

**任务**: 创建文案解析 Agent

```typescript
task(
  subagent_type: 'deep',
  load_skills: ['langchain-agent', 'nextjs-common'],
  prompt: `
1. TASK: 创建小说文案解析 Agent
2. EXPECTED OUTCOME:
   - 使用 LangGraph StateGraph
   - 节点：parseScript, splitScenes, extractCharacters
   - 输出：分镜数组 + 角色列表
3. REQUIRED TOOLS:
   - StateGraph, END
   - ChatAnthropic / ChatOpenAI
   - Zod Schema
4. MUST DO:
   - 定义清晰的 State 接口
   - 每个节点有独立函数
   - 使用结构化输出
5. MUST NOT DO:
   - 硬编码提示词
   - 跳过错误处理
   - 直接返回非结构化数据
6. CONTEXT:
   - 参考 src/lib/langchain/chains/chapterParser.ts
   - LangGraph 规范文档
`
)
```

---

## 5. 常见问题

### 5.1 如何查看已安装的 Skills?

```bash
# 查看 skills 目录
ls -la .qwen/skills/

# 查看技能配置
cat .qwen/skills.json
```

### 5.2 Skills 文件在哪里?

```
.qwen/
└── skills/
    ├── nextjs-common.md
    ├── nextjs-api.md
    ├── nextjs-component.md
    ├── mongodb-repo.md
    ├── rematch-model.md
    ├── langchain-agent.md
    ├── testing-e2e.md
    ├── testing-unit.md
    ├── volcengine-api.md
    └── ffmpeg-video.md
```

### 5.3 如何创建新的 Skill?

**步骤 1**: 创建 Markdown 文件

```bash
touch .qwen/skills/my-new-skill.md
```

**步骤 2**: 编写 Skill 内容

```markdown
# My New Skill

## 用途
描述这个 Skill 的用途

## 规范
1. 规范 1
2. 规范 2

## 示例
代码示例

## 参考文件
- src/path/to/reference.ts
```

**步骤 3**: 在 `skills.json` 中注册

```json
{
  "skills": [
    {
      "name": "my-new-skill",
      "path": ".qwen/skills/my-new-skill.md",
      "description": "新技能描述"
    }
  ]
}
```

### 5.4 Skills 加载失败怎么办？

**问题**: `Error: Skill not found: nextjs-api`

**解决方案**:

1. 检查 skills 文件是否存在：
   ```bash
   ls -la .qwen/skills/nextjs-api.md
   ```

2. 检查 `skills.json` 配置：
   ```bash
   cat .qwen/skills.json
   ```

3. 重新安装 skills（如果有备份）：
   ```bash
   cp .qwen/skills.json.backup .qwen/skills.json
   ```

### 5.5 多个 Skills 冲突怎么办？

**原则**:

1. **具体优先**: 更具体的 Skill 覆盖通用 Skill
2. **显式优先**: 明确声明的规则优先
3. **最新优先**: 后加载的规则覆盖先加载的

**示例**:

```typescript
// nextjs-common: 一般 API 响应格式
// nextjs-api: 特定 API 规范（优先）

task(
  load_skills: ['nextjs-api', 'nextjs-common'],
  // nextjs-api 中的规则会覆盖 nextjs-common 中的冲突规则
)
```

---

## 6. Skills 内容模板

### 6.1 Skill 文档结构

```markdown
# {Skill 名称}

## 用途
简短描述这个 Skill 的用途

## 核心规范

### 1. 规范名称
详细说明

**✅ 正确做法**:
```typescript
// 代码示例
```

**❌ 错误做法**:
```typescript
// 反面教材
```

### 2. 规范名称
...

## 参考文件
- src/path/to/file1.ts
- src/path/to/file2.ts

## 相关文档
- docs/xxx.md
```

### 6.2 示例：nextjs-api Skill

```markdown
# Next.js API 路由开发规范

## 用途
规范 API 路由开发，确保响应格式、错误处理一致

## 核心规范

### 1. 响应格式
所有 API 必须返回 `ApiResponse<T>` 格式

**✅ 正确**:
```typescript
import { NextResponse } from 'next/server';
import type { ApiResponse } from '@/types/api';

export async function GET(): Promise<NextResponse<ApiResponse<Project[]>>> {
  const projects = await projectRepository.findAll();
  return NextResponse.json({ success: true, data: projects });
}
```

**❌ 错误**:
```typescript
// 直接返回数据，没有 ApiResponse 包装
export async function GET() {
  return NextResponse.json({ projects });
}
```

### 2. 错误处理
使用 `AppError` 统一处理错误

**✅ 正确**:
```typescript
import { AppError, ErrorCode } from '@/lib/errors';

try {
  const project = await projectRepository.findById(id);
  if (!project) {
    throw new AppError('项目不存在', ErrorCode.PROJECT_NOT_FOUND, 404);
  }
} catch (error) {
  if (error instanceof AppError) {
    return NextResponse.json(
      { success: false, error: error.code, message: error.message },
      { status: error.statusCode }
    );
  }
  throw error;
}
```

### 3. Repository 模式
禁止直接使用 Model，必须通过 Repository

**✅ 正确**:
```typescript
import { projectRepository } from '@/lib/db/repositories';

const projects = await projectRepository.findAll();
```

**❌ 错误**:
```typescript
import { Project } from '@/lib/db/models/Project';

const projects = await Project.find({}); // 违反规范！
```

## 参考文件
- src/app/api/projects/route.ts
- src/lib/api/middleware.ts
- src/types/api/index.ts

## 相关文档
- docs/02-NextJS-TypeScript 规范.md
- docs/04-MongoDB-Mongoose 规范.md
```

---

## 📝 更新记录

| 版本 | 日期 | 修改内容 | 作者 |
|------|------|---------|------|
| 1.0.0 | 2026-02-26 | 初始版本 | PasAI Team |

---

**重要提示**: 任何代码修改前，必须先确认需要加载哪些 Skills。这是保证代码质量的关键步骤。
