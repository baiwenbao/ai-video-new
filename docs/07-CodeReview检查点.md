# Code Review 检查点

本文档定义了 PasAI 漫解说项目的 Code Review 检查点，确保代码质量和架构一致性。

## 目录

- [类型安全](#类型安全-typescript)
- [架构与设计模式](#架构与设计模式)
- [Next.js 与 React](#nextjs-与-react)
- [数据库 (MongoDB + Mongoose)](#数据库-mongodb--mongoose)
- [LangChain / LangGraph](#langchain--langgraph)
- [Rematch 状态管理](#rematch-状态管理)
- [API 设计](#api-设计)
- [错误处理](#错误处理)
- [性能考虑](#性能考虑)
- [代码质量](#代码质量)

---

## 类型安全 (TypeScript)

### 检查点

#### ✓ 1. 无 `any` 类型使用

**错误示例**:
```typescript
const data: any = response.data;
```

**正确示例**:
```typescript
const data: unknown = response.data;
if (typeof data === 'object' && data !== null && 'name' in data) {
  const name = (data as { name: string }).name;
}
```

**验证方法**:
```bash
grep -r ":\s*any[^a-zA-Z]" src/
```

#### ✓ 2. 无 `as any` 类型断言

**错误示例**:
```typescript
const model = (global as any).mongoose;
```

**正确示例**:
```typescript
interface GlobalMongoose {
  mongoose?: MongooseCache;
}
declare global {
  var mongoose: GlobalMongoose;
}
```

#### ✓ 3. 无 `@ts-ignore` 或 `@ts-expect-error`

这些注释会绕过类型检查，只有在极少数情况下（第三方库类型错误）才允许使用。
如果必须使用，必须添加详细注释说明原因。

```typescript
// @ts-ignore - 第三方库类型定义错误，等待官方修复
const result = library.function();
```

#### ✓ 4. 所有函数都有类型定义

**错误示例**:
```typescript
function processData(data) {
  return data.map(item => item.value);
}
```

**正确示例**:
```typescript
function processData(data: Array<{ value: number }>): number[] {
  return data.map(item => item.value);
}
```

#### ✓ 5. 接口定义对象，类型定义联合类型

**正确示例**:
```typescript
// 对象使用 interface
interface User {
  id: string;
  name: string;
}

// 联合类型使用 type
type Status = 'draft' | 'processing' | 'completed';
type Result = { success: true; data: T } | { success: false; error: string };
```

---

## 架构与设计模式

### 检查点

#### ✓ 1. 数据库操作使用 Repository 模式

**禁止**: 直接使用 Model 进行查询
```typescript
// ❌ 禁止
import { Project } from '@/lib/db/models/Project';
const projects = await Project.find({});
```

**允许**: 通过 Repository 层
```typescript
// ✅ 正确
import { projectRepository } from '@/lib/db/repositories/ProjectRepository';
const projects = await projectRepository.findAll();
```

**验证方法**:
```bash
# 检查是否有直接使用 Model.find
ast_grep_search --pattern="Project.find($$$)" --lang=typescript
```

#### ✓ 2. 状态更新通过 Rematch dispatch

**禁止**: 直接调用 setState（在客户端组件中）
```typescript
// ❌ 禁止
const [projects, setProjects] = useState([]);
useEffect(() => {
  const data = fetchProjects();
  setProjects(data); // 不符合规范
}, []);
```

**允许**: 通过 Rematch effects
```typescript
// ✅ 正确
const dispatch = useDispatch<Dispatch>();
useEffect(() => {
  dispatch.project.fetchProjects();
}, [dispatch]);
```

#### ✓ 3. LangGraph Agent 采用串行处理模式

**原则**: 单章节/分镜逐个处理完成后再处理下一个，而非并行批量处理。

**错误示例**: 并行处理多个分镜
```typescript
// ❌ 禁止 - 并行处理多个分镜
async function processScenes(scenes: Scene[]) {
  const results = await Promise.all(
    scenes.map(scene => processScene(scene))
  );
  return results;
}
```

**正确示例**: 串行处理，每个分镜完成后再处理下一个
```typescript
// ✅ 正确 - 串行处理
async function processScene(state: AgentState): Promise<Partial<AgentState>> {
  const currentScene = state.scenes[state.currentSceneIndex];
  // 处理当前分镜
  // ...
  return {
    scenes: updatedScenes,
    currentSceneIndex: state.currentSceneIndex + 1,
  };
}

// 条件边：检查是否还有未处理的分镜
function shouldContinue(state: AgentState): string {
  if (state.currentSceneIndex < state.scenes.length - 1) {
    return 'continue'; // 继续处理下一个分镜
  }
  return 'calculate_timeline';
}
```

#### ✓ 4. API 返回使用 `ApiResponse<T>` 格式

**接口定义**:
```typescript
interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}
```

**正确示例**:
```typescript
export async function GET(): Promise<NextResponse<ApiResponse<Project[]>>> {
  try {
    const projects = await projectRepository.findAll();
    return NextResponse.json({ success: true, data: projects });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: '获取项目失败' },
      { status: 500 }
    );
  }
}
```

---

## Next.js 与 React

### 检查点

#### ✓ 1. Server Components 和 Client Components 正确使用

**原则**: 默认 Server Component，只在需要交互状态/浏览器 API 时才使用 Client Component。

**正确示例**:
```typescript
// app/page.tsx - Server Component (默认)
import { ProjectList } from '@/components/ProjectList';
import { projectRepository } from '@/lib/db/repositories/ProjectRepository';

export default async function HomePage() {
  const projects = await projectRepository.findAll(); // 服务端查询

  return (
    <main>
      <h1>我的项目</h1>
      <ProjectList projects={projects} /> {/* 可能为 Client Component */}
    </main>
  );
}

// components/ProjectList.tsx - Client Component
'use client'; // 标记为 Client Component

import { useSelector } from 'react-redux';
import type { RootState } from '@/lib/rematch';

export function ProjectList({ projects }: { projects: Project[] }) {
  const { loading } = useSelector((state: RootState) => state.loading.models.project);
  // ... 需要交互的代码
}
```

#### ✓ 2. 'use client' 只在必要时使用

**错误示例**: 不需要交互却使用 Client Component
```typescript
'use client'; // ❌ 不必要
export function Header() {
  return <header><h1>PasAI</h1></header>;
}
```

#### ✓ 3. 组件使用 PascalCase 命名

**正确示例**:
```typescript
export function SceneCard() { }  // ✅ PascalCase
export const Timeline = () => { };  // ✅ PascalCase
```

**错误示例**:
```typescript
export function sceneCard() { }  // ❌ camelCase
```

#### ✓ 4. 导入顺序符合规范

**顺序**: React/Next.js → 第三方库 → @/ 别名 → 相对路径

**正确示例**:
```typescript
import { useState, useEffect } from 'react';  // 1. React
import { NextResponse } from 'next/server';     // 1. Next.js
import { z } from 'zod';                       // 2. 第三方库
import { Project } from '@/types/project';     // 3. @/ 别名
import { utils } from './utils';               // 4. 相对路径
```

---

## 数据库 (MongoDB + Mongoose)

### 检查点

#### ✓ 1. Schema 定义包含必要的验证器

**正确示例**:
```typescript
const ProjectSchema = new Schema<IProject, IProjectModel>(
  {
    name: {
      type: String,
      required: [true, '项目名称是必需的'],
      trim: true,
      maxlength: [100, '项目名称不能超过100个字符']
    },
    status: {
      type: String,
      enum: ['draft', 'processing', 'completed', 'error'],
      default: 'draft'
    },
  },
  { timestamps: true }
);
```

#### ✓ 2. 索引策略合理

**正确示例**:
```typescript
// 复合索引 - 用于常用查询组合
ProjectSchema.index({ status: 1, createdAt: -1 });

// 文本索引 - 用于搜索功能
ProjectSchema.index({ name: 'text', description: 'text' });

// 唯一索引 - 确保唯一性
UserSchema.index({ email: 1 }, { unique: true });
```

#### ✓ 3. 查询使用 lean() 或投影优化

**正确示例**:
```typescript
// 只读查询使用 lean() 提高性能
const projects = await Project.find().lean();

// 使用投影只返回需要的字段
const projects = await Project.find({}, 'name status createdAt');
```

#### ✓ 4. 事务处理使用 withTransaction 工具

**正确示例**:
```typescript
import { withTransaction } from '@/lib/db/utils/transaction';

async function createProjectWithScenes(projectData: any, scenes: any[]) {
  return withTransaction(async (session) => {
    const project = await Project.create([projectData], { session });
    return project[0];
  });
}
```

---

## LangChain / LangGraph

### 检查点

#### ✓ 1. LCEL 使用 `RunnableSequence.from` 构建链

**正确示例**:
```typescript
export const scriptParserChain = RunnableSequence.from([
  {
    novelContent: (input: { content: string }) => input.content,
    format_instructions: () => outputParser.getFormatInstructions()
  },
  scriptPrompt,
  new ChatOpenAI({ modelName: 'gpt-4', temperature: 0.3 }),
  outputParser
]);
```

#### ✓ 2. 输出结构使用 `z.object` 定义 Schema

**正确示例**:
```typescript
const SceneSchema = z.object({
  id: z.string(),
  narration: z.string(),
  characters: z.array(z.object({
    name: z.string(),
    dialogue: z.string().optional(),
  })),
  visualPrompt: z.string(),
  motionType: z.enum(['zoom_in', 'zoom_out', 'pan_left', 'pan_right', 'static']),
});
```

#### ✓ 3. Agent 节点函数返回正确状态更新

**正确示例**:
```typescript
async function processScene(state: AgentState): Promise<Partial<AgentState>> {
  // 处理逻辑...

  return {
    scenes: updatedScenes,          // 返回部分状态更新
    currentSceneIndex: state.currentSceneIndex + 1,
  };
}
```

#### ✓ 4. 状态机流转逻辑正确

**验证点**:
- 条件边函数返回正确的分支名称
- 状态更新部分（Partial<AgentState>）只包含需要改变的字段
- 循环终止条件正确

**正确示例**:
```typescript
function shouldContinue(state: AgentState): string {
  if (state.currentSceneIndex < state.scenes.length - 1) {
    return 'continue';  // 对应 .addEdge 或 .addConditionalEdges 中的分支名
  }
  return 'calculate_timeline';
}
```

---

## Rematch 状态管理

### 检查点

#### ✓ 1. State 保持扁平化，避免深层嵌套

**错误示例**:
```typescript
interface ProjectState {
  current: {
    scenes: {
      items: Scene[];  // ❌ 深层嵌套
    };
  };
}
```

**正确示例**:
```typescript
interface ProjectState {
  items: Project[];           // ✅ 扁平化
  currentProject: Project | null;  // 最多两层
}
```

#### ✓ 2. Reducers 保持纯函数

**原则**: Reducers 只计算新状态，不包含副作用（如 API 调用、日志等）。

**错误示例**:
```typescript
reducers: {
  addProject(state, project: Project) {
    console.log('Adding project...', project);  // ❌ 副作用
    fetch('/api/audit', { method: 'POST', body: JSON.stringify(project) });  // ❌ 副作用
    return { ...state, items: [...state.items, project] };
  },
}
```

**正确示例**:
```typescript
reducers: {
  addProject(state, project: Project) {
    return { ...state, items: [...state.items, project] };  // ✅ 纯函数
  },
}
```

#### ✓ 3. 副作用放在 effects 中

**正确示例**:
```typescript
effects: (dispatch) => ({
  async createProject(input: CreateProjectInput) {
    try {
      const project = await projectApi.create(input);  // 副操作在这里
      dispatch.project.addProject(project);  // 更新状态
      return project;
    } catch (error) {
      dispatch.project.setError(error.message);
      throw error;
    }
  },
}),
```

#### ✓ 4. 使用 loading 插件追踪异步状态

**配置**:
```typescript
import loadingPlugin from '@rematch/loading';
import { init } from '@rematch/core';

const store = init({
  models,
  plugins: [
    loadingPlugin({ type: 'full' }),  // 追踪所有异步 effect
  ],
});
```

**使用**:
```typescript
const { loading } = useSelector(
  (state: RootState) => ({
    loading: state.loading.models.project.fetchProjects,
  })
);
```

---

## API 设计

### 检查点

#### ✓ 1. 路由命名符合 RESTful 规范

**正确示例**:
```
GET     /api/projects           # 获取项目列表
GET     /api/projects/:id       # 获取单个项目
POST    /api/projects           # 创建项目
PUT     /api/projects/:id       # 更新项目
DELETE  /api/projects/:id       # 删除项目
```

#### ✓ 2. 错误统一封装在 error 字段

**正确示例**:
```typescript
return NextResponse.json(
  { success: false, error: '创建项目失败' },  // 统一错误格式
  { status: 500 }
);
```

#### ✓ 3. 使用 NextResponse.json 返回

**正确示例**:
```typescript
return NextResponse.json({ success: true, data: project });
return NextResponse.json({ success: false, error: 'Not found' }, { status: 404 });
```

#### ✓ 4. 适当的 HTTP 状态码

- `200` / `201`: 成功
- `400`: 请求错误（参数验证失败）
- `401`: 未认证
- `403`: 无权限
- `404`: 资源不存在
- `500`: 服务器错误

---

## 错误处理

### 检查点

#### ✓ 1. 无空 catch 块

**错误示例**:
```typescript
try {
  await api.call();
} catch (e) {
  // ❌ 空 catch 块，静默吞掉错误
}
```

**正确示例**:
```typescript
try {
  await api.call();
} catch (error) {
  console.error('API 调用失败:', error);
  showErrorToast('操作失败，请重试');
  throw error;
}
```

#### ✓ 2. 错误信息清晰明确

**正确示例**:
```typescript
try {
  const project = await projectRepository.findById(id);
  if (!project) {
    throw new Error(`项目不存在: ${id}`);
  }
} catch (error) {
  throw new AppError('获取项目失败', 'PROJECT_NOT_FOUND', 404);
}
```

#### ✓ 3. 异步操作有适当的错误捕获

**正确示例**:
```typescript
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const project = await projectRepository.create(body);
    return NextResponse.json({ success: true, data: project });
  } catch (error) {
    console.error('创建项目失败:', error);
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : '创建失败' },
      { status: 500 }
    );
  }
}
```

#### ✓ 4. 外部 API 调用有重试策略

**正确示例**:
```typescript
async function callWithRetry<T>(
  fn: () => Promise<T>,
  maxRetries = 3
): Promise<T> {
  for (let i = 0; i < maxRetries; i++) {
    try {
      return await fn();
    } catch (error) {
      if (i === maxRetries - 1) throw error;
      await new Promise(resolve => setTimeout(resolve, 2 ** i * 1000));
    }
  }
  throw new Error('Max retries exceeded');
}
```

---

## 性能考虑

### 检查点

#### ✓ 1. 避免不必要的重渲染

**正确示例**:
```typescript
// 使用 useCallback 缓存函数
const handleSceneClick = useCallback((sceneId: string) => {
  dispatch.scene.selectScene(sceneId);
}, [dispatch]);

// 使用 useMemo 缓存计算结果
const sortedScenes = useMemo(
  () => scenes.slice().sort((a, b) => a.order - b.order),
  [scenes]
);
```

#### ✓ 2. 图片使用 next/image 优化

**正确示例**:
```typescript
import Image from 'next/image';

<SceneThumbnail
  src={imageUrl}
  alt={scene.title}
  width={320}
  height={180}
  loading="lazy"
/>
```

#### ✓ 3. 大列表使用虚拟滚动（如适用）

**推荐库**: `react-window`, `react-virtualized`

#### ✓ 4. 数据查询已优化（索引、投影）

**正确示例**:
```typescript
// 只查询需要的字段
const projects = await Project.find({}, 'name status createdAt').lean();
// 利用索引
const projects = await Project.find({ status: 'draft' }).sort({ createdAt: -1 });
```

---

## 代码质量

### 检查点

#### ✓ 1. 代码组织清晰，职责分离

**原则**: 单一职责，每个函数/组件只做一件事。

#### ✓ 2. 无重复代码

**原则**: 提取公共逻辑到工具函数或 hooks。

#### ✓ 3. 函数/组件命名语义化

**正确示例**:
```typescript
export function SceneCard() { }              // ✅ 清晰
export function fetchProjects() { }          // ✅ 动词开头
export const calculateTimeline = () => { }; // ✅ 描述功能
```

#### ✓ 4. 变量命名 camelCase，常量 SCREAMING_SNAKE

**正确示例**:
```typescript
const sceneId = 'scene-1';           // ✅ camelCase
const maxRetries = 3;               // ✅ camelCase
const API_BASE_URL = 'https://...'; // ✅ SCREAMING_SNAKE
```

---

## 自动化检查命令

使用以下命令快速检查常见问题：

```bash
# 检查 any 类型
grep -rn ":\s*any\[^a-zA-Z\]" src/

# 检查 as any
grep -rn "as any" src/

# 检查 @ts-ignore 或 @ts-expect-error
grep -rn "@ts-ignore\|@ts-expect-error" src/

# 检查空 catch 块
grep -A2 "catch" src/ | grep -B1 "^\s*}"

# 检查直接使用 Model.find
ast_grep_search --pattern="Project\.find\(($$$)\)" --lang=typescript
```

---

## Code Review 流程

### 1. 提交 PR 前

- [ ] 更新 PR 模板，填写所有必填项
- [ ] 对照"代码规范审查清单"自查
- [ ] 运行 `npm run lint` 和 `npm run build`
- [ ] 确保所有检查项通过

### 2. Reviewer 检查

- [ ] 逐个检查点审查
- [ ] 对不符合规范的地方提出具体修改建议
- [ ] 指出潜在的性能和安全问题
- [ ] 关注边界情况处理

### 3. 修改与验证

- [ ] 根据 Reviewer 意见修改代码
- [ ] 更新自查清单，标记已修复项
- [ ] 再次运行自动化检查
- [ ] 通知 Reviewer 复查

---

## 参考文档

- [Next.js + TypeScript 规范](./02-NextJS-TypeScript规范.md)
- [LangChain + LangGraph 规范](./03-LangChain-LangGraph规范.md)
- [MongoDB + Mongoose 规范](./04-MongoDB-Mongoose规范.md)
- [Rematch 状态管理规范](./05-Rematch状态管理.md)
- [AGENTS.md](../AGENTS.md)
