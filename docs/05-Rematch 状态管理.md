# Rematch 状态管理指南

> **版本**: 1.0.0  
> **最后更新**: 2026-02-26  
> **技术栈**: Rematch 2.x + React-Redux 9.x

---

## 📋 目录

- [1. Rematch 简介](#1-rematch 简介)
- [2. 项目状态架构](#2-项目状态架构)
- [3. Model 开发规范](#3-model 开发规范)
- [4. 组件使用规范](#4-组件使用规范)
- [5. 异步操作规范](#5-异步操作规范)
- [6. 最佳实践](#6-最佳实践)
- [7. 常见错误](#7-常见错误)

---

## 1. Rematch 简介

### 1.1 为什么选择 Rematch?

Rematch 是 Redux 的增强库，提供更简洁的 API：

| 特性 | Redux | Rematch |
|------|-------|---------|
| 样板代码 | 多 (Actions, Reducers, Store) | 少 (只需 Model) |
| 异步处理 | 需要 redux-thunk/saga | 内置 effects |
| TypeScript | 需要复杂类型定义 | 自动推断 |
| 学习曲线 | 陡峭 | 平缓 |

### 1.2 核心概念

```
Model
├── state      ← 状态数据
├── reducers   ← 同步状态修改 (纯函数)
└── effects    ← 异步操作 (API 调用、副作用)

Store
├── models     ← 所有 Model 的集合
└── dispatch   ← 状态修改入口

Selectors (可选)
└── 从 state 中派生数据
```

---

## 2. 项目状态架构

### 2.1 状态模型总览

```
src/lib/rematch/
└── models/
    ├── index.ts           ← Store 初始化
    ├── project.ts         ← 项目状态
    ├── chapter.ts         ← 章节状态 (TODO)
    ├── scene.ts           ← 场景状态 (TODO)
    ├── ui.ts              ← UI 状态 (loading, toast 等)
    └── user.ts            ← 用户状态 (TODO)
```

### 2.2 状态关系图

```
┌─────────────────────────────────────────────────────────┐
│                      Store Root                          │
├─────────────────────────────────────────────────────────┤
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐  │
│  │   project    │  │     ui       │  │    scene     │  │
│  │              │  │              │  │              │  │
│  │ - list       │  │ - loading    │  │ - current    │  │
│  │ - current    │  │ - toast      │  │ - selected   │  │
│  │ - chapters   │  │ - modal      │  │ - timeline   │  │
│  └──────────────┘  └──────────────┘  └──────────────┘  │
│                                                          │
│  dispatch: {                                             │
│    project: { fetchList, setCurrent, addChapter, ... },  │
│    ui: { showLoading, hideLoading, showToast, ... },     │
│    scene: { select, update, ... }                        │
│  }                                                       │
└─────────────────────────────────────────────────────────┘
```

### 2.3 数据流向

```
用户交互
    ↓
Component.dispatch.project.fetchProject(id)
    ↓
effects: fetchProject (异步 API 调用)
    ↓
API: GET /api/projects/:id
    ↓
reducers: setCurrent (同步更新 state)
    ↓
state.project.current = { ... }
    ↓
useSelector 订阅的组件自动重新渲染
```

---

## 3. Model 开发规范

### 3.1 Model 基本结构

```typescript
// src/lib/rematch/models/project.ts
import { createModel } from '@rematch/core';
import type { RootModel } from './index';
import type { Project, ProjectCreateInput, ProjectUpdateInput } from '@/types/domain/project';
import { projectApi } from '@/lib/api/project';

export interface ProjectState {
  // 项目列表
  list: Project[];
  // 当前项目
  current: Project | null;
  // 加载状态
  loading: boolean;
  // 错误信息
  error: string | null;
}

export const project = createModel<RootModel>()({
  // Model 名称 (用于 dispatch 和 useSelector)
  name: 'project',

  // 初始状态
  state: {
    list: [],
    current: null,
    loading: false,
    error: null,
  } as ProjectState,

  // Reducers: 同步状态修改
  reducers: {
    // 设置项目列表
    setList(state, payload: Project[]): ProjectState {
      return {
        ...state,
        list: payload,
        error: null,
      };
    },

    // 设置当前项目
    setCurrent(state, payload: Project | null): ProjectState {
      return {
        ...state,
        current: payload,
        error: null,
      };
    },

    // 设置加载状态
    setLoading(state, payload: boolean): ProjectState {
      return {
        ...state,
        loading: payload,
      };
    },

    // 设置错误
    setError(state, payload: string | null): ProjectState {
      return {
        ...state,
        loading: false,
        error: payload,
      };
    },

    // 添加项目到列表
    addOne(state, payload: Project): ProjectState {
      return {
        ...state,
        list: [...state.list, payload],
      };
    },

    // 更新列表中的项目
    updateOne(state, payload: Project): ProjectState {
      return {
        ...state,
        list: state.list.map((p) => (p.id === payload.id ? payload : p)),
        current: state.current?.id === payload.id ? payload : state.current,
      };
    },

    // 从列表中删除项目
    deleteOne(state, payload: string): ProjectState {
      return {
        ...state,
        list: state.list.filter((p) => p.id !== payload),
        current: state.current?.id === payload ? null : state.current,
      };
    },
  },

  // Effects: 异步操作
  effects: (dispatch) => ({
    // 获取项目列表
    async fetchList(_payload: void, rootState: RootState): Promise<void> {
      dispatch.project.setLoading(true);
      try {
        const projects = await projectApi.getList();
        dispatch.project.setList(projects);
      } catch (error) {
        const message = error instanceof Error ? error.message : '获取项目列表失败';
        dispatch.project.setError(message);
        dispatch.ui.showToast({
          title: '获取项目列表失败',
          description: message,
          variant: 'error',
        });
      } finally {
        dispatch.project.setLoading(false);
      }
    },

    // 获取单个项目
    async fetchProject(id: string): Promise<void> {
      dispatch.project.setLoading(true);
      try {
        const project = await projectApi.getById(id);
        dispatch.project.setCurrent(project);
      } catch (error) {
        const message = error instanceof Error ? error.message : '获取项目失败';
        dispatch.project.setError(message);
        dispatch.ui.showToast({
          title: '获取项目失败',
          description: message,
          variant: 'error',
        });
      } finally {
        dispatch.project.setLoading(false);
      }
    },

    // 创建项目
    async createProject(payload: ProjectCreateInput): Promise<Project | null> {
      dispatch.project.setLoading(true);
      try {
        const project = await projectApi.create(payload);
        dispatch.project.addOne(project);
        dispatch.ui.showToast({
          title: '创建成功',
          description: `项目 "${project.name}" 已创建`,
          variant: 'success',
        });
        return project;
      } catch (error) {
        const message = error instanceof Error ? error.message : '创建项目失败';
        dispatch.project.setError(message);
        dispatch.ui.showToast({
          title: '创建失败',
          description: message,
          variant: 'error',
        });
        return null;
      } finally {
        dispatch.project.setLoading(false);
      }
    },

    // 更新项目
    async updateProject(payload: { id: string; data: ProjectUpdateInput }): Promise<void> {
      const { id, data } = payload;
      try {
        const updated = await projectApi.update(id, data);
        dispatch.project.updateOne(updated);
        dispatch.ui.showToast({
          title: '更新成功',
          description: `项目 "${updated.name}" 已更新`,
          variant: 'success',
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : '更新项目失败';
        dispatch.project.setError(message);
        dispatch.ui.showToast({
          title: '更新失败',
          description: message,
          variant: 'error',
        });
      }
    },

    // 删除项目
    async deleteProject(id: string): Promise<void> {
      try {
        await projectApi.delete(id);
        dispatch.project.deleteOne(id);
        dispatch.ui.showToast({
          title: '删除成功',
          description: '项目已删除',
          variant: 'success',
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : '删除项目失败';
        dispatch.project.setError(message);
        dispatch.ui.showToast({
          title: '删除失败',
          description: message,
          variant: 'error',
        });
      }
    },
  }),
});
```

### 3.2 Reducers 规范

**✅ 正确做法**:

```typescript
reducers: {
  // 1. 使用具体类型
  setCurrent(state, payload: Project | null): ProjectState {
    return { ...state, current: payload };
  },

  // 2. 保持不可变更新
  updateOne(state, payload: Project): ProjectState {
    return {
      ...state,
      list: state.list.map(p => p.id === payload.id ? payload : p),
    };
  },

  // 3. 处理错误状态
  setError(state, payload: string | null): ProjectState {
    return { ...state, loading: false, error: payload };
  },
}
```

**❌ 错误做法**:

```typescript
reducers: {
  // ❌ 直接修改 state (可变)
  setCurrent(state, payload) {
    state.current = payload;
    return state;
  },

  // ❌ 没有类型定义
  updateOne(state, payload) {
    state.list.push(payload);
    return state;
  },

  // ❌ 返回 undefined
  setError(state, payload) {
    if (!payload) return; // 错误！必须返回新状态
    return { ...state, error: payload };
  },
}
```

### 3.3 Effects 规范

**✅ 正确做法**:

```typescript
effects: (dispatch) => ({
  // 1. 使用 try-catch-finally 处理错误
  async fetchProject(id: string): Promise<void> {
    dispatch.project.setLoading(true);
    try {
      const data = await projectApi.getById(id);
      dispatch.project.setCurrent(data);
    } catch (error) {
      dispatch.project.setError(error instanceof Error ? error.message : '失败');
    } finally {
      dispatch.project.setLoading(false);
    }
  },

  // 2. 调用其他 model 的 effects
  async deleteProject(id: string): Promise<void> {
    await projectApi.delete(id);
    dispatch.project.deleteOne(id);
    dispatch.ui.showToast({ title: '删除成功', variant: 'success' });
  },

  // 3. 返回数据给调用方
  async createProject(payload: ProjectCreateInput): Promise<Project | null> {
    try {
      const project = await projectApi.create(payload);
      dispatch.project.addOne(project);
      return project; // 返回给调用组件
    } catch {
      return null;
    }
  },
})
```

**❌ 错误做法**:

```typescript
effects: (dispatch) => ({
  // ❌ 没有错误处理
  async fetchProject(id: string) {
    const data = await projectApi.getById(id);
    dispatch.project.setCurrent(data);
  },

  // ❌ 直接修改 state
  async updateProject(payload) {
    state.current = payload; // 错误！
  },

  // ❌ 没有设置 loading 状态
  async fetchList() {
    const list = await projectApi.getList();
    dispatch.project.setList(list);
    // 没有 setLoading(false)
  },
})
```

---

## 4. 组件使用规范

### 4.1 读取 State

```typescript
// src/components/home/ProjectList.tsx
'use client';

import { useSelector, useDispatch } from '@/lib/rematch';
import { ProjectCard } from './ProjectCard';

export function ProjectList() {
  // 读取 state
  const { list, loading, error } = useSelector((state) => state.project);

  if (loading) {
    return <div>加载中...</div>;
  }

  if (error) {
    return <div className="text-red-500">错误：{error}</div>;
  }

  if (list.length === 0) {
    return <div>暂无项目</div>;
  }

  return (
    <div className="grid gap-4">
      {list.map((project) => (
        <ProjectCard key={project.id} project={project} />
      ))}
    </div>
  );
}
```

### 4.2 Dispatch Actions

```typescript
// src/components/project/ProjectEditor.tsx
'use client';

import { useDispatch } from '@/lib/rematch';
import { useState } from 'react';

export function ProjectEditor({ projectId }: { projectId: string }) {
  const dispatch = useDispatch();
  const [name, setName] = useState('');

  const handleSave = async () => {
    // 调用 effect
    await dispatch.project.updateProject({
      id: projectId,
      data: { name },
    });

    // 刷新数据
    await dispatch.project.fetchProject(projectId);
  };

  return (
    <div>
      <input value={name} onChange={(e) => setName(e.target.value)} />
      <button onClick={handleSave}>保存</button>
    </div>
  );
}
```

### 4.3 使用 Hooks 封装

```typescript
// src/hooks/useProjectHandlers.ts
import { useDispatch, useSelector } from '@/lib/rematch';
import { useRouter } from 'next/navigation';

export function useProjectHandlers() {
  const dispatch = useDispatch();
  const router = useRouter();
  const currentProject = useSelector((state) => state.project.current);

  // 创建项目
  const createProject = async (name: string, description?: string) => {
    const project = await dispatch.project.createProject({
      name,
      description,
    });

    if (project) {
      router.push(`/project/${project.id}`);
    }

    return project;
  };

  // 删除项目
  const deleteProject = async (id: string) => {
    await dispatch.project.deleteProject(id);
    router.push('/');
  };

  // 刷新项目
  const refreshProject = async (id: string) => {
    await dispatch.project.fetchProject(id);
  };

  return {
    createProject,
    deleteProject,
    refreshProject,
    currentProject,
  };
}
```

---

## 5. 异步操作规范

### 5.1 API 调用封装

```typescript
// src/lib/api/project.ts
import { apiClient } from '@/lib/utils/axios';
import type { Project, ProjectCreateInput, ProjectUpdateInput } from '@/types/domain/project';
import type { ApiResponse } from '@/types/api';

export const projectApi = {
  // 获取列表
  async getList(): Promise<Project[]> {
    const response = await apiClient.get<ApiResponse<Project[]>>('/api/projects');
    return response.data.data;
  },

  // 获取单个
  async getById(id: string): Promise<Project> {
    const response = await apiClient.get<ApiResponse<Project>>(`/api/projects/${id}`);
    return response.data.data;
  },

  // 创建
  async create(data: ProjectCreateInput): Promise<Project> {
    const response = await apiClient.post<ApiResponse<Project>>('/api/projects', data);
    return response.data.data;
  },

  // 更新
  async update(id: string, data: ProjectUpdateInput): Promise<Project> {
    const response = await apiClient.patch<ApiResponse<Project>>(`/api/projects/${id}`, data);
    return response.data.data;
  },

  // 删除
  async delete(id: string): Promise<void> {
    await apiClient.delete(`/api/projects/${id}`);
  },
};
```

### 5.2 错误处理

```typescript
// src/lib/rematch/models/ui.ts
export interface ToastMessage {
  id?: string;
  title: string;
  description?: string;
  variant: 'success' | 'error' | 'info' | 'warning';
  duration?: number;
}

export const ui = createModel<RootModel>()({
  name: 'ui',
  state: {
    loading: false,
    toasts: [] as ToastMessage[],
  },
  reducers: {
    showLoading(state): UIState {
      return { ...state, loading: true };
    },
    hideLoading(state): UIState {
      return { ...state, loading: false };
    },
    addToast(state, payload: ToastMessage): UIState {
      return { ...state, toasts: [...state.toasts, { ...payload, id: crypto.randomUUID() }] };
    },
    removeToast(state, id: string): UIState {
      return { ...state, toasts: state.toasts.filter((t) => t.id !== id) };
    },
  },
  effects: (dispatch) => ({
    // 显示 Toast，自动消失
    async showToast(payload: ToastMessage): Promise<void> {
      const id = crypto.randomUUID();
      dispatch.ui.addToast({ ...payload, id });

      const duration = payload.duration ?? 3000;
      if (duration > 0) {
        await new Promise((resolve) => setTimeout(resolve, duration));
        dispatch.ui.removeToast(id);
      }
    },
  }),
});
```

---

## 6. 最佳实践

### 6.1 State 设计原则

1. **扁平化**: 避免深层嵌套
2. **规范化**: 使用 ID 作为 key，而非数组索引
3. **单一来源**: 同一数据只在一个 model 中管理
4. **派生数据用 selector**: 不直接存储在 state 中

```typescript
// ✅ 好的设计
state: {
  byId: {
    'proj_1': { id: 'proj_1', name: 'Project 1' },
    'proj_2': { id: 'proj_2', name: 'Project 2' },
  },
  allIds: ['proj_1', 'proj_2'],
}

// ❌ 不好的设计
state: {
  list: [
    { id: 'proj_1', name: 'Project 1' },
    { id: 'proj_2', name: 'Project 2' },
  ],
}
```

### 6.2 Selector 使用

```typescript
// src/lib/rematch/selectors/project.ts
import { createSelector } from '@reduxjs/toolkit';
import type { RootState } from '../models';

// 基础 selector
export const selectProject = (state: RootState) => state.project;

// 派生 selector
export const selectCurrentProject = createSelector(
  [selectProject],
  (project) => project.current
);

export const selectProjectList = createSelector(
  [selectProject],
  (project) => project.list
);

// 带参数的 selector
export const selectProjectById = createSelector(
  [selectProject, (_: RootState, id: string) => id],
  (project, id) => project.list.find((p) => p.id === id)
);
```

### 6.3 性能优化

```typescript
// 1. 使用 shallow 比较
import { shallowEqual } from 'react-redux';

const { list, loading } = useSelector(
  (state) => ({
    list: state.project.list,
    loading: state.project.loading,
  }),
  shallowEqual
);

// 2. 使用 createSelector 避免重复计算
const expensiveSelector = createSelector(
  [selectProjectList],
  (list) => {
    // 耗时计算
    return list.map(/* ... */);
  }
);

// 3. 避免在 render 中创建新对象
// ❌ 不好
<div onClick={() => dispatch.project.fetchProject(id)} />

// ✅ 好
const handleClick = useCallback(() => {
  dispatch.project.fetchProject(id);
}, [dispatch, id]);
<div onClick={handleClick} />
```

---

## 7. 常见错误

### 7.1 直接修改 State

```typescript
// ❌ 错误
reducers: {
  addOne(state, payload) {
    state.list.push(payload);
    return state;
  },
}

// ✅ 正确
reducers: {
  addOne(state, payload) {
    return { ...state, list: [...state.list, payload] };
  },
}
```

### 7.2 Effects 中没有错误处理

```typescript
// ❌ 错误
effects: (dispatch) => ({
  async fetchProject(id: string) {
    const data = await api.get(id);
    dispatch.project.setCurrent(data);
  },
})

// ✅ 正确
effects: (dispatch) => ({
  async fetchProject(id: string): Promise<void> {
    dispatch.project.setLoading(true);
    try {
      const data = await api.get(id);
      dispatch.project.setCurrent(data);
    } catch (error) {
      dispatch.project.setError(error.message);
    } finally {
      dispatch.project.setLoading(false);
    }
  },
})
```

### 7.3 在 Effects 中直接返回数据

```typescript
// ❌ 错误 - 没有返回给调用方
effects: (dispatch) => ({
  async createProject(payload) {
    dispatch.project.setLoading(true);
    const project = await api.create(payload);
    dispatch.project.addOne(project);
    dispatch.project.setLoading(false);
    // 没有 return
  },
})

// ✅ 正确
effects: (dispatch) => ({
  async createProject(payload): Promise<Project> {
    dispatch.project.setLoading(true);
    try {
      const project = await api.create(payload);
      dispatch.project.addOne(project);
      return project; // 返回给调用方
    } finally {
      dispatch.project.setLoading(false);
    }
  },
})
```

### 7.4 忘记初始化 State

```typescript
// ❌ 错误
state: {
  list: undefined, // 会导致 useSelector 报错
  current: null,
}

// ✅ 正确
state: {
  list: [],
  current: null,
  loading: false,
  error: null,
} as ProjectState
```

---

## 📝 更新记录

| 版本 | 日期 | 修改内容 | 作者 |
|------|------|---------|------|
| 1.0.0 | 2026-02-26 | 初始版本 | PasAI Team |

---

**提示**: 编写 Model 时，参考 `src/lib/rematch/models/ui.ts` 作为模板。
