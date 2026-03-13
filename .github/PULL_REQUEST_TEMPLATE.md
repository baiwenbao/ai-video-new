## 描述

简要描述这个 PR 的内容和目的。

## 变更类型

- [ ] 新功能 (feature)
- [ ] Bug 修复 (bugfix)
- [ ] 重构 (refactor)
- [ ] 性能优化 (performance)
- [ ] 文档更新 (docs)
- [ ] 测试 (tests)
- [ ] 其他 (other):

## 相关 Issue

连接到相关的 Issue: fixes #<issue number>

## 代码规范审查清单

### 类型安全 (TypeScript)
- [ ] 无 `any` 类型使用
- [ ] 无 `as any` 类型断言
- [ ] 无 `@ts-ignore` 或 `@ts-expect-error`
- [ ] 所有函数都有类型定义
- [ ] 接口定义对象，类型定义联合类型

### 架构与设计模式
- [ ] 数据库操作使用 Repository 模式（禁止直接 Model.find）
- [ ] 状态更新通过 Rematch dispatch（禁止直接 setState）
- [ ] LangGraph Agent 采用串行处理模式
- [ ] API 返回使用 `ApiResponse<T>` 格式

### Next.js 与 React
- [ ] Server Components 和 Client Components 正确使用
- [ ] 'use client' 只在必要时使用
- [ ] 组件使用 PascalCase 命名
- [ ] 导入顺序符合规范：React/Next.js → 第三方库 → @/ → 相对路径

### 数据库 (MongoDB + Mongoose)
- [ ] Schema 定义包含必要的验证器
- [ ] 索引策略合理
- [ ] 查询使用 lean() 或投影优化
- [ ] 事务处理使用 withTransaction 工具

### LangChain / LangGraph
- [ ] LCEL 使用 `RunnableSequence.from` 构建链
- [ ] 输出结构使用 `z.object` 定义 Schema
- [ ] Agent 节点函数返回正确状态更新
- [ ] 状态机流转逻辑正确

### Rematch 状态管理
- [ ] State 保持扁平化，避免深层嵌套
- [ ] Reducers 保持纯函数
- [ ] 副作用放在 effects 中
- [ ] 使用 loading 插件追踪异步状态

### API 设计
- [ ] 路由命名符合 RESTful 规范
- [ ] 错误统一封装在 error 字段
- [ ] 使用 NextResponse.json 返回
- [ ] 适当的 HTTP 状态码

### 错误处理
- [ ] 无空 catch 块
- [ ] 错误信息清晰明确
- [ ] 异步操作有适当的错误捕获
- [ ] 外部 API 调用有重试策略

### 性能考虑
- [ ] 避免不必要的重渲染
- [ ] 图片使用 next/image 优化
- [ ] 大列表使用虚拟滚动（如适用）
- [ ] 数据查询已优化（索引、投影）

### 代码质量
- [ ] 代码组织清晰，职责分离
- [ ] 无重复代码
- [ ] 函数/组件命名语义化
- [ ] 变量命名 camelCase，常量 SCREAMING_SNAKE

## 验证步骤

描述如何验证这些更改：

1.
2.
3.

## 截图/录屏

如果有 UI 变更，请提供截图或录屏。

## 检查

- [ ] 代码通过 `npm run lint` 无错误
- [ ] 代码通过 `npm run build` 无错误
- [ ] 所有自测已通过
- [ ] 已更新相关文档（如需要）
- [ ] 已将变更点告知 reviewer（如有复杂逻辑）

## Reviewer 注意事项

请重点审查以下方面：

1. **架构合理性**: 是否符合项目的架构设计原则
2. **类型安全**: TypeScript 类型定义是否完整
3. **性能影响**: 是否有潜在的性能问题
4. **可维护性**: 代码是否易于理解和维护
5. **边界情况**: 是否考虑了所有可能的边界情况
