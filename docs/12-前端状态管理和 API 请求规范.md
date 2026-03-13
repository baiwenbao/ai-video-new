# 前端状态管理和 API 请求规范

## 更新时间
2026-02-26

## 核心原则

### 1. 禁止在组件中直接使用 fetch

**❌ 错误示例**
```typescript
// src/app/project/[id]/page.tsx
const handleRegenerate = async (envId: string) => {
  const res = await fetch(`/api/projects/${projectId}/scene-environments/${envId}/regenerate`, {
    method: 'POST',
  });
  const data = await res.json();
  if (data.success) {
    await dispatch.project.fetchProject(projectId);
  }
};
```

**✅ 正确示例**
```typescript
// src/app/project/[id]/page.tsx
const handleRegenerate = async (envId: string) => {
  dispatch.ui.setRegeneratingEnvironmentId(envId);
  try {
    const result = await dispatch.project.regenerateEnvironment({ projectId, envId });
    if (!result.success) {
      dispatch.ui.addNotification({
        type: 'error',
        message: result.error || '重新生成失败',
      });
    } else {
      dispatch.ui.addNotification({
        type: 'success',
        message: '重新生成成功',
      });
    }
  } finally {
    dispatch.ui.setRegeneratingEnvironmentId(null);
  }
};
```

### 2. 所有 API 调用必须通过 Redux Effects

**原因**：
- 统一错误处理
- 统一 loading 状态管理
- 统一通知系统
- 便于测试和调试
- 符合 Rematch 架构规范

### 3. Loading 状态必须使用 Redux Store

**❌ 错误示例**
```typescript
const [regenerating, setRegenerating] = useState(false);

const handleRegenerate = async () => {
  setRegenerating(true);
  await api.call();
  setRegenerating(false);
};
```

**✅ 正确示例**
```typescript
const regeneratingId = useSelector((state: RootState) => state.ui.regeneratingEnvironmentId);

const handleRegenerate = async (envId: string) => {
  dispatch.ui.setRegeneratingEnvironmentId(envId);
  try {
    await dispatch.project.regenerateEnvironment({ projectId, envId });
  } finally {
    dispatch.ui.setRegeneratingEnvironmentId(null);
  }
};
```

### 4. 错误提示使用 Notification 系统

**❌ 错误示例**
```typescript
if (!result.success) {
  alert(result.error || '操作失败');
}
```

**✅ 正确示例**
```typescript
if (!result.success) {
  dispatch.ui.addNotification({
    type: 'error',
    message: result.error || '操作失败',
  });
}
```

---

## 实现步骤

### 步骤 1：在 Rematch Model 中添加 Effect

```typescript
// src/lib/rematch/models/project.ts
async regenerateEnvironment({ projectId, envId }: { projectId: string; envId: string }) {
  const response = await axiosInstance.post<unknown>(
    `/projects/${projectId}/scene-environments/${envId}/regenerate`
  );
  if ((response.data as { success: boolean }).success) {
    // 重新获取项目数据以更新环境列表
    await dispatch.project.fetchProject(projectId);
  }
  return response.data;
}
```

### 步骤 2：在 UI Model 中添加 Loading 状态

```typescript
// src/lib/rematch/models/ui.ts
export interface UIState {
  // ... 其他状态
  regeneratingEnvironmentId: string | null;
}

const initialState: UIState = {
  // ... 其他状态
  regeneratingEnvironmentId: null,
};

export const ui = createModel()({
  state: initialState,
  reducers: {
    // ... 其他 reducers
    setRegeneratingEnvironmentId(state, environmentId: string | null) {
      return { ...state, regeneratingEnvironmentId: environmentId };
    },
  },
});
```

### 步骤 3：在组件中使用 Store 状态

```typescript
// src/app/project/[id]/page.tsx
const regeneratingEnvironmentId = useSelector(
  (state: RootState) => state.ui.regeneratingEnvironmentId
);

const handleRegenerateEnvironment = async (envId: string) => {
  dispatch.ui.setRegeneratingEnvironmentId(envId);
  try {
    const result = await dispatch.project.regenerateEnvironment({ projectId, envId });
    if (!result.success) {
      dispatch.ui.addNotification({
        type: 'error',
        message: result.error || '重新生成失败',
      });
    } else {
      dispatch.ui.addNotification({
        type: 'success',
        message: '重新生成成功',
      });
    }
  } catch (err) {
    dispatch.ui.addNotification({
      type: 'error',
      message: '重新生成失败',
    });
  } finally {
    dispatch.ui.setRegeneratingEnvironmentId(null);
  }
};
```

### 步骤 4：传递回调给子组件

```typescript
// src/app/project/[id]/page.tsx
<SceneEnvironmentSection
  environments={displayProject.sceneEnvironmentLibrary || []}
  onRegenerateEnvironment={handleRegenerateEnvironment}
  regeneratingId={regeneratingEnvironmentId}
/>
```

```typescript
// src/components/project/SceneEnvironmentSection.tsx
interface SceneEnvironmentSectionProps {
  onRegenerateEnvironment?: (envId: string) => Promise<void>;
  regeneratingId?: string | null;
}

export function SceneEnvironmentSection({
  onRegenerateEnvironment,
  regeneratingId = null,
}: SceneEnvironmentSectionProps) {
  return (
    <button
      onClick={() => onRegenerateEnvironment?.(env.id)}
      disabled={regeneratingId === env.id}
    >
      {regeneratingId === env.id ? '生成中...' : '重新生成'}
    </button>
  );
}
```

---

## 状态管理选择指南

### 使用 Redux Store 的场景

- ✅ 跨组件共享的状态（如项目数据、用户信息）
- ✅ 需要持久化的状态
- ✅ 复杂异步操作的状态（loading、error）
- ✅ 多个组件需要同步的状态
- ✅ API 请求的 loading 状态

### 使用组件内 State 的场景

- ✅ 仅用于单个组件的 UI 临时状态
- ✅ 表单输入值（未提交前）
- ✅ 局部筛选/排序状态
- ✅ 展开/收起状态
- ✅ 临时对话框显示状态

### 判断口诀

> **"组件销毁后还需要吗？"**
> - YES → Redux
> - NO → 组件内 state

> **"其他组件需要访问吗？"**
> - YES → Redux
> - NO → 组件内 state

---

## 完整示例

### Model 层

```typescript
// src/lib/rematch/models/project.ts
import { axiosInstance } from '@/lib/utils/axios';
import { createModel } from '@rematch/core';

export const project = createModel()({
  state: {
    items: [],
    currentProject: null,
    error: null,
  },

  reducers: {
    setProjects(state, projects: Project[]) {
      return { ...state, items: projects };
    },
    setCurrentProject(state, project: Project | null) {
      return { ...state, currentProject: project };
    },
    setError(state, error: string | null) {
      return { ...state, error };
    },
  },

  effects: (dispatch) => ({
    async fetchProject(projectId: string) {
      const response = await axiosInstance.get(`/projects/${projectId}`);
      const project = (response.data as { success: boolean; data: Project }).data;
      dispatch.project.setCurrentProject(project);
    },

    async regenerateEnvironment({ projectId, envId }: { projectId: string; envId: string }) {
      const response = await axiosInstance.post(
        `/projects/${projectId}/scene-environments/${envId}/regenerate`
      );
      if ((response.data as { success: boolean }).success) {
        await dispatch.project.fetchProject(projectId);
      }
      return response.data;
    },
  }),
});
```

### UI Model 层

```typescript
// src/lib/rematch/models/ui.ts
import { createModel } from '@rematch/core';

export interface UIState {
  notifications: Notification[];
  regeneratingEnvironmentId: string | null;
}

const initialState: UIState = {
  notifications: [],
  regeneratingEnvironmentId: null,
};

export const ui = createModel()({
  state: initialState,

  reducers: {
    addNotification(state, notification: Omit<Notification, 'id'>) {
      const id = Math.random().toString(36).substr(2, 9);
      return {
        ...state,
        notifications: [...state.notifications, { ...notification, id }],
      };
    },
    removeNotification(state, id: string) {
      return {
        ...state,
        notifications: state.notifications.filter(n => n.id !== id),
      };
    },
    setRegeneratingEnvironmentId(state, id: string | null) {
      return { ...state, regeneratingEnvironmentId: id };
    },
  },
});
```

### 页面组件层

```typescript
// src/app/project/[id]/page.tsx
'use client';

import { useSelector, useDispatch } from 'react-redux';
import type { RootState, Dispatch } from '@/lib/rematch';

export default function ProjectEditorPage() {
  const projectId = useParams().id as string;
  const project = useSelector((state: RootState) => state.project.currentProject);
  const regeneratingId = useSelector((state: RootState) => state.ui.regeneratingEnvironmentId);
  const dispatch = useDispatch<Dispatch>();

  const handleRegenerateEnvironment = async (envId: string) => {
    dispatch.ui.setRegeneratingEnvironmentId(envId);
    try {
      const result = await dispatch.project.regenerateEnvironment({ projectId, envId });
      if (!result.success) {
        dispatch.ui.addNotification({
          type: 'error',
          message: result.error || '重新生成失败',
        });
      } else {
        dispatch.ui.addNotification({
          type: 'success',
          message: '重新生成成功',
        });
      }
    } catch (err) {
      dispatch.ui.addNotification({
        type: 'error',
        message: '重新生成失败',
      });
    } finally {
      dispatch.ui.setRegeneratingEnvironmentId(null);
    }
  };

  return (
    <SceneEnvironmentSection
      environments={project?.sceneEnvironmentLibrary || []}
      onRegenerateEnvironment={handleRegenerateEnvironment}
      regeneratingId={regeneratingId}
    />
  );
}
```

### 子组件层

```typescript
// src/components/project/SceneEnvironmentSection.tsx
interface SceneEnvironmentSectionProps {
  environments: SceneEnvironment[];
  onRegenerateEnvironment?: (envId: string) => Promise<void>;
  regeneratingId?: string | null;
}

export function SceneEnvironmentSection({
  environments,
  onRegenerateEnvironment,
  regeneratingId = null,
}: SceneEnvironmentSectionProps) {
  return (
    <div>
      {environments.map((env) => (
        <button
          key={env.id}
          onClick={() => onRegenerateEnvironment?.(env.id)}
          disabled={regeneratingId === env.id}
        >
          {regeneratingId === env.id ? '生成中...' : '重新生成'}
        </button>
      ))}
    </div>
  );
}
```

---

## 检查清单

在提交前端代码前，请检查：

- [ ] 是否使用了 `fetch`？→ 改为 Redux effect + `axiosInstance`
- [ ] 是否使用了 `alert()`？→ 改为 `dispatch.ui.addNotification()`
- [ ] 是否使用了本地 `useState` 管理 loading？→ 改为 Redux store 状态
- [ ] 是否有完整的错误处理？→ try/catch + finally
- [ ] 是否通知用户操作结果？→ success/error notification
- [ ] loading 状态是否正确清除？→ finally 块中重置

---

## 相关文档

- [Rematch 状态管理规范](./05-Rematch 状态管理.md)
- [Next.js + TypeScript 规范](./02-NextJS-TypeScript 规范.md)
- [AI 开发流程规范](./09-AI 开发流程规范.md)

---

## 更新日志

| 日期 | 更新内容 |
|------|---------|
| 2026-02-26 | 初始版本，规范前端状态管理和 API 请求 |
