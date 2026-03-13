# Next.js + TypeScript 开发规范

> **版本**: 1.1.0
> **最后更新**: 2026-03-02
> **状态**: 📘 活文档（与代码保持同步）

---

## 📋 目录

- [1. 技术栈概述](#1-技术栈概述)
- [2. TypeScript 配置](#2-typescript-配置)
- [3. TypeScript 规范](#3-typescript-规范)
- [4. 代码规范](#4-代码规范)
- [5. 组件开发规范](#5-组件开发规范)
- [6. API 路由开发规范](#6-api-路由开发规范)
- [7. 最佳实践](#7-最佳实践)
- [8. 常见错误](#8-常见错误)

---

## 1. 技术栈概述

**当前使用的版本**：
- Next.js: 16.1.6 (App Router)
- React: 19.2.3
- TypeScript: 5.x
- Tailwind CSS: 4.1.18
- Rematch: 2.2.0

> 📖 **详细信息请参考**: [00-项目开发总览.md](./00-项目开发总览.md)

---

## 2. TypeScript 配置

### 2.1 严格模式启用（强制）

```json
{
  "compilerOptions": {
    "strict": true,
    "noImplicitAny": true,
    "strictNullChecks": true,
    "strictFunctionTypes": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "noImplicitReturns": true,
    "noFallthroughCasesInSwitch": true,
    "esModuleInterop": true,
    "skipLibCheck": true
  }
}
```

### 2.2 路径别名

```json
{
  "compilerOptions": {
    "paths": {
      "@/*": ["./src/*"],
      "@/components/*": ["./src/components/*"],
      "@/lib/*": ["./src/lib/*"],
      "@/hooks/*": ["./src/hooks/*"],
      "@/types/*": ["./src/types/*"]
    }
  }
}
```

---

## 3. TypeScript 规范

### 3.1 类型定义原则

**✅ 正确做法**:

```typescript
// 1. 使用 interface 定义对象
interface Project {
  id: string;
  name: string;
  status: ProjectStatus;
  createdAt: Date;
}

// 2. 使用 type 定义联合类型
type ProjectStatus = 'draft' | 'processing' | 'completed' | 'error';

// 3. 使用泛型增强类型复用
interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}

// 4. 使用 unknown + 类型守卫代替 any
function processData(data: unknown): Project {
  if (isValidProject(data)) {
    return data;
  }
  throw new Error('Invalid project data');
}
```

**❌ 错误做法**:

```typescript
// ❌ 禁止使用 any
const data: any = fetchData();

// ❌ 禁止使用 as any
const project = unknownData as any;

// ❌ 禁止使用 @ts-ignore
// @ts-ignore
const result = someFunction();
```

### 3.2 函数类型定义

```typescript
// ✅ 推荐：显式定义参数和返回类型
function calculateProjectDuration(project: Project): number {
  return project.scenes.reduce((total, scene) => total + scene.duration, 0);
}

// ✅ 回调类型
type ProgressCallback = (progress: number, message: string) => void;

function processProject(
  projectId: string,
  onProgress: ProgressCallback
): Promise<void> {
  // ...
}
```

---

## 4. 代码规范

### 4.1 文件命名

| 类型 | 命名规则 | 示例 |
|------|---------|------|
| React 组件 | PascalCase | `ProjectCard.tsx` |
| 工具函数 | camelCase | `calculateTimeline.ts` |
| 常量 | SCREAMING_SNAKE_CASE | `MAX_RETRY_COUNT` |
| Hooks | camelCase, use 前缀 | `useProject.ts` |
| 类型定义 | PascalCase 或 .types.ts | `Project.ts` 或 `types.ts` |

### 4.2 导入顺序

```typescript
// 1. React/Next.js 相关
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';

// 2. 第三方库
import axios from 'axios';
import { z } from 'zod';

// 3. @/ 别名导入
import { Project } from '@/lib/db/models/Project';
import { useProjectHandlers } from '@/hooks/useProjectHandlers';

// 4. 相对路径导入（同级或近邻）
import { SceneCard } from './SceneCard';
import { timelineUtils } from '../utils/timeline';

// 5. 类型导入（单独）
import type { ProjectCreateInput } from '@/types';
```

### 4.3 常量使用

```typescript
// ✅ 推荐：使用常量避免魔法数字
const MAX_RETRY_COUNT = 3;
const DEFAULT_TIMEOUT = 30000;
const MOTION_TYPES = ['static', 'zoom_in', 'zoom_out', 'pan_left', 'pan_right', 'dynamic'] as const;

// ❌ 避免：魔法数字
if (retryCount > 3) { }
setTimeout(callback, 30000);
```

---

## 5. 组件开发规范

### 5.1 组件结构

```typescript
'use client';  // Client Component

// 1. 导入
import { useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';

// 2. 类型定义
interface Props {
  projectId: string;
  onSave?: () => void;
}

// 3. 组件定义
export function ProjectEditor({ projectId, onSave }: Props) {
  // 3.1 Hooks
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  // 3.2 计算属性
  const canEdit = !loading;

  // 3.3 事件处理
  const handleSave = useCallback(async () => {
    setLoading(true);
    try {
      // 保存逻辑
      onSave?.();
    } finally {
      setLoading(false);
    }
  }, [projectId, onSave]);

  // 3.4 渲染
  return (
    <div className="p-4">
      {/* JSX */}
      <button onClick={handleSave} disabled={!canEdit}>
        保存
      </button>
    </div>
  );
}
```

### 5.2 Props 命名

```typescript
// ✅ 推荐：清晰的 Props 命名
interface ProjectCardProps {
  project: Project;              // 单数使用完整名称
  projects: Project[];           // 复数加 s
  isLoading: boolean;            // 布尔值用 is/has 前缀
  hasPermission: boolean;
  onDelete: (id: string) => void;  // 事件处理用 on 前缀
  onEdit?: (id: string) => void;   // 可选用 ? 标记
}

// ❌ 避免：不清晰的命名
interface Props {
  p: Project;            // 缩写不清晰
  list: Project[];       // list 没有说明是什么
  loading: boolean;      // 缺少 is 前缀
  delete: (id: string) => void;  // 缺少 on 前缀
}
```

### 5.3 条件渲染

```typescript
// ✅ 推荐：使用三元运算符和 &&
<div>
  {isLoading ? (
    <LoadingSpinner />
  ) : (
    <ProjectContent />
  )}

  {error && <ErrorMessage message={error} />}
</div>

// ❌ 避免：不必要的逻辑
<div>
  {isLoading === true && <LoadingSpinner />}  // 直接用 isLoading
  {projectList !== undefined && <ProjectList />}  // 只需检查存在
</div>
```

---

## 6. API 路由开发规范

### 6.1 API 响应格式（统一）

```typescript
// src/lib/types/api.ts
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: unknown;
  };
  meta?: {
    timestamp?: string;
    requestId?: string;
  };
}

// 成功响应
export function successResponse<T>(data: T): ApiResponse<T> {
  return {
    success: true,
    data,
    meta: { timestamp: new Date().toISOString() },
  };
}

// 错误响应
export function errorResponse(
  code: string,
  message: string,
  details?: unknown
): ApiResponse<never> {
  return {
    success: false,
    error: { code, message, details },
    meta: { timestamp: new Date().toISOString() },
  };
}
```

### 6.2 API 路由结构

```typescript
// src/app/api/projects/[id]/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { projectRepository } from '@/lib/db/repositories';
import { successResponse, errorResponse } from '@/lib/types/api';

/**
 * GET /api/projects/:id
 * 获取单个项目详情
 */
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;

    // 1. 验证 ID
    if (!id) {
      return NextResponse.json(errorResponse('INVALID_ID', 'Project ID is required'), { status: 400 });
    }

    // 2. 查询数据
    const project = await projectRepository.findById(id);

    // 3. 检查结果
    if (!project) {
      return NextResponse.json(errorResponse('NOT_FOUND', 'Project not found'), { status: 404 });
    }

    // 4. 返回成功响应
    return NextResponse.json(successResponse(project));
  } catch (error) {
    console.error('Get project error:', error);
    return NextResponse.json(
      errorResponse('INTERNAL_ERROR', 'Failed to get project'),
      { status: 500 }
    );
  }
}
```

### 6.3 请求验证

```typescript
import { z } from 'zod';

// 定义 Schema
const createProjectSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  styleId: z.string().min(1, 'Style ID is required'),
  description: z.string().max(500).optional(),
});

export async function POST(request: NextRequest) {
  try {
    // 1. 解析请求体
    const body = await request.json();

    // 2. 验证数据
    const validatedData = createProjectSchema.parse(body);

    // 3. 创建项目
    const project = await projectRepository.create(validatedData);

    // 4. 返回成功
    return NextResponse.json(successResponse(project), { status: 201 });
  } catch (error) {
    // 处理验证错误
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        errorResponse('VALIDATION_ERROR', 'Invalid input data', error.errors),
        { status: 400 }
      );
    }

    // 处理其他错误
    return NextResponse.json(
      errorResponse('INTERNAL_ERROR', 'Failed to create project'),
      { status: 500 }
    );
  }
}
```

---

## 7. 最佳实践

### 7.1 组件拆分

```typescript
// ✅ 推荐：拆分为小组件
export function ProjectEditor({ projectId }: Props) {
  return (
    <div className="p-4">
      <ProjectHeader projectId={projectId} />
      <ProjectForm projectId={projectId} />
      <ProjectFooter projectId={projectId} />
    </div>
  );
}

// ❌ 避免：一个组件包含太多逻辑
export function ProjectEditor({ projectId }: Props) {
  // 500+ 行代码
}
```

### 7.2 Hooks 封装

```typescript
// ✅ 推荐：将复杂逻辑封装到 Hooks
export function useProjectEditor(projectId: string) {
  const [project, setProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(false);

  const loadProject = useCallback(async () => {
    setLoading(true);
    try {
      const data = await projectApi.getById(projectId);
      setProject(data);
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  const saveProject = useCallback(async (updates: Partial<Project>) => {
    if (!project) return;

    setLoading(true);
    try {
      const updated = await projectApi.update(projectId, updates);
      setProject(updated);
    } finally {
      setLoading(false);
    }
  }, [projectId, project]);

  useEffect(() => {
    loadProject();
  }, [loadProject]);

  return { project, loading, saveProject };
}
```

### 7.3 错误边界

```typescript
// components/ErrorBoundary.tsx
'use client';

interface ErrorBoundaryProps {
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

export function ErrorBoundary({ children, fallback }: ErrorBoundaryProps) {
  return <React.Suspense fallback={fallback}>{children}</React.Suspense>;
}
```

---

## 8. 常见错误

### 8.1 类型错误处理

```typescript
// ❌ 错误：使用 as any
const project = response.data as any;

// ✅ 正确：使用类型守卫
function isProject(obj: unknown): obj is Project {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'name' in obj &&
    typeof obj.name === 'string'
  );
}
```

### 8.2 依赖管理

```typescript
// ❌ 错误：依赖数组不正确
useEffect(() => {
  fetchProjects();
}, []);  // 缺少依赖

// ✅ 正确：eslint-config-next.js 会自动检查
useEffect(() => {
  fetchProjects();
}, [fetchProjects]);  // 包含所有依赖
```

### 8.3 内存泄漏

```typescript
// ❌ 错误：未清理订阅
useEffect(() => {
  const subscription = projectStore.subscribe();
  // 缺少清理函数
}, []);

// ✅ 正确：清理订阅
useEffect(() => {
  const subscription = projectStore.subscribe();
  return () => {
    subscription.unsubscribe();
  };
}, []);
```

---

## 📝 更新记录

| 版本 | 日期 | 修改内容 | 作者 |
|------|------|---------|------|
| 1.1.0 | 2026-03-02 | 移除重复的技术栈表格，改为引用 | PasAI Team |
| 1.0.0 | 2026-03-02 | 初始版本 | PasAI Team |

---

**提示**: 本文档与 AGENTS.md 中的代码规范保持一致，请遵循共同的 TypeScript 严格模式和代码风格。
