# PasAI 漫解说 - Agent Guide

AI 视频生成系统 (Next.js + LangChain + Volcengine)。

## 使用中文回答

## 快速命令

```bash
npm run dev              # 开发服务器 (localhost:3000)
npm run build            # 生产构建
npm run lint             # ESLint 检查
```

---

## ⚠️ 重要：修改代码时必须使用 skill

在任何代码修改任务（新建、编辑、重构）中，**必须加载对应的 skills**：

```typescript
// API 路由开发
task(
  category="deep",
  load_skills=['nextjs-api', 'nextjs-common'],
  prompt="实现功能...",
  run_in_background=false
)

// React 组件开发
task(
  category="deep",
  load_skills=['nextjs-component', 'nextjs-common'],
  prompt="实现功能...",
  run_in_background=false
)

// MongoDB + Repository 开发
task(
  category="deep",
  load_skills=['mongodb-repo', 'nextjs-common'],
  prompt="实现功能...",
  run_in_background=false
)

// Rematch 状态管理开发
task(
  category="deep",
  load_skills=['rematch-model', 'nextjs-common'],
  prompt="实现功能...",
  run_in_background=false
)

// LangGraph Agent 开发
task(
  category="deep",
  load_skills=['langchain-agent', 'nextjs-common'],
  prompt="实现功能...",
  run_in_background=false
)

// 全栈功能开发（多个 skills）
task(
  category="deep",
  load_skills=['nextjs-api', 'mongodb-repo', 'rematch-model', 'nextjs-common'],
  prompt="实现功能...",
  run_in_background=false
)
```

**为什么必须：**
- Skills 包含项目的 TypeScript 严格模式、API 响应格式、状态管理模式
- AI 按需加载 skills，只参考相关规范编写代码
- 避免违反规范（如使用 any、直接 Model.find 等）

**Skill 选择指南：**
- `nextjs-common` - 所有任务必须加载（通用规范）
- `nextjs-api` - API 路由开发
- `nextjs-component` - React 组件开发
- `mongodb-repo` - MongoDB Schema + Repository
- `rematch-model` - Rematch 状态管理
- `langchain-agent` - LangGraph Agent 开发

---

## 🔗 关键文档引用

详细的技术规范、目录结构、环境配置等信息，请参考以下文档：

- 📖 **[项目开发总览](docs/00-项目开发总览.md)** - 项目定位、技术栈、功能模块
- 📂 **[项目目录结构](docs/01-项目目录结构.md)** - 目录组织、文件命名规范
- 💻 **[NextJS-TypeScript 规范](docs/02-NextJS-TypeScript 规范.md)** - TypeScript 规范、组件开发、API 开发
- 🤖 **[LangChain-LangGraph 规范](docs/03-LangChain-LangGraph 规范.md)** - AI 编排层、提示词工程
- 🗄 **[MongoDB-Mongoose 规范](docs/04-MongoDB-Mongoose 规范.md)** - 数据库开发、Repository 模式
- 📦 **[Rematch 状态管理](docs/05-Rematch 状态管理.md)** - 状态管理规范
- 🎨 **[火山引擎 API 集成](docs/06-火山引擎 API 集成规范.md)** - 文生图、图生视频、语音合成

---

## 📝 项目结构（简化版）

```
src/
├── app/                  # Next.js App Router
│   ├── api/             # API 路由
│   ├── project/[id]/    # 项目编辑器
│   └── project/new/    # 新建项目
├── components/          # React 组件 (PascalCase)
├── hooks/               # 自定义 Hooks
├── lib/
│   ├── db/             # MongoDB + Mongoose
│   ├── services/       # 业务服务层
│   ├── langchain/      # LangGraph agents
│   ├── rematch/        # 状态管理
│   ├── volcengine/     # 火山引擎 API
│   └── utils/          # 工具函数
└── types/               # TypeScript 类型
```

详细说明请参考：[01-项目目录结构.md](docs/01-项目目录结构.md)

---

## ✅ Code Review 流程

### 提交 PR 前
1. 填写 PR 模板中的所有检查项 (`.github/PULL_REQUEST_TEMPLATE.md`)
2. 对照 `docs/07-CodeReview 检查点.md` 自查
3. 确保所有检查清单已勾选

### Reviewer 检查
1. 逐个检查点审查（类型安全、架构、设计模式等）
2. 对不符合规范的地方提出具体修改建议
3. 关注架构合理性、类型安全、性能影响

### 提交前检查
1. 对照 `docs/07-CodeReview 检查点.md` 逐项自查
2. `npm run lint` 无错误（ESLint 检查）
3. `lsp_diagnostics` 清洁（实时类型检查）

---

## 🔒 安全编辑协议（强制执行）

### ⚠️ 修改代码前必须遵守的规则

**任何代码修改前，AI 必须在回复中明确声明以下内容，否则用户有权拒绝接受修改：**

#### 1. 编辑前声明（必须提供）

```markdown
**编辑计划**
- 目标文件：`src/...`
- 变更类型：[新增功能 / Bug 修复 / 重构 / 性能优化]
- 变更范围：
  - 变更点 1：行 X-Y，[具体修改内容]
  - 变更点 2：行 A-B，[具体修改内容]
- 预计影响：[向后兼容 / 破坏性变更 / 需要迁移]
- 回退方案：`git checkout HEAD -- <文件路径>`
```

#### 2. 编辑复杂度限制（强制执行）

| 指标 | 限制 | 超限处理 |
|------|------|---------|
| 单次编辑行数 | ≤ 20 行 | 超过则必须拆分为多次编辑 |
| 同时修改文件数 | ≤ 3 个 | 超过则需警告用户 |
| 单次编辑后错误数 | 0 个 | >2 个则立即停止，回退 |
| 修复尝试次数 | ≤ 2 次 | ≥3 次则请求人工介入 |

#### 3. 标准编辑流程（7 步验证）

**每次编辑必须遵循以下流程：**

```typescript
// Step 1: 读取目标文件，建立上下文
read({ filePath: 'src/...' });

// Step 2: 声明编辑计划（见上方模板）
// 在回复中明确列出变更点

// Step 3: 执行单个编辑（≤ 20 行）
edit({ filePath: '...', edits: [...] });

// Step 4: 重新读取文件，验证变更
read({ filePath: 'src/...', offset: X, limit: Y });
// 确认变更已正确应用

// Step 5: 类型检查
lsp_diagnostics({ filePath: 'src/...', severity: 'all' });
// 必须无 error

// Step 6: 如果有错误
if (diagnostics.errors > 0) {
  // 立即修复（小范围）
  // 或：回退到编辑前状态
}

// Step 7: 完成逻辑单元后提交
git add <文件>
git commit -m "<描述性提交信息>"
```

#### 4. 编辑策略约束

**必须遵守的编辑策略：**

```typescript
// ✅ 推荐：小步插入
edit({
  edits: [{
    op: 'insert',
    pos: 'LINE#X|AB',
    lines: "// 新增代码"
  }]
});

// ✅ 推荐：单行替换
edit({
  edits: [{
    op: 'replace',
    pos: 'LINE#X|AB',  // 只替换 1 行
    lines: '修正后的代码'
  }]
});

// ❌ 禁止：大范围替换（除非用户明确要求）
edit({
  edits: [{
    op: 'replace',
    pos: 'LINE#10|AB',
    end: 'LINE#100|CD',  // 替换 90 行！
    lines: '...'
  }]
});
```

#### 5. Git 安全检查点

**以下情况必须创建 git checkpoint：**

- [ ] 开始复杂重构前
- [ ] 修改核心业务逻辑前
- [ ] 单次编辑超过 30 行
- [ ] 文件已有未提交变更

**Checkpoint 命令：**
```bash
git add -A
git commit -m "checkpoint: <描述>"
```

**回退协议（连续 2 次修复失败后）：**
```bash
git checkout HEAD -- <文件路径>
```

#### 6. 验证证据要求

**每次编辑完成后，必须向用户提供以下证据：**

```markdown
**验证结果**
- ✅ `lsp_diagnostics`: 0 errors, 0 warnings
- ✅ 文件读取正常：确认变更已应用
- ✅ 原有功能未破坏：[关键函数签名未变]
- ✅ Git 提交：`abc123` (如有)
```

**如果验证失败，必须说明：**

```markdown
**验证失败报告**
- ❌ 错误数：N 个
- 错误列表：
  1. 行 X: [错误描述]
  2. 行 Y: [错误描述]
- 修复方案：[立即修复 / 回退 / 请求人工]
- 下一步：[具体行动]
```

#### 7. 紧急情况处理

**当检测到以下情况时，AI 必须立即停止并报告用户：**

1. **编辑后错误数 > 2 个**
   - 停止继续编辑
   - 评估损坏程度
   - 请求用户决策（修复 / 回退 / 人工）

2. **连续修复失败 ≥ 2 次**
   - 执行 `git checkout HEAD -- <文件>`
   - 报告失败原因
   - 建议替代方案

3. **修复尝试 ≥ 3 次**
   - 停止自动修复
   - 列出已尝试的方案
   - 明确请求人工介入

#### 8. 用户权利声明

**用户有权要求 AI：**

- 在编辑前提供更详细的变更说明
- 要求分步执行复杂修改
- 在任何时候要求回退到 git checkpoint
- 拒绝接受未提供验证证据的修改
- 要求 AI 列出所有变更文件的 diff 摘要

---

## 📝 编辑记录模板

**AI 在完成任务后，必须使用以下格式报告：**

```markdown
## 编辑完成报告

### 变更文件
1. `src/lib/auth.ts` (+25 行，-3 行)
2. `src/types/auth.ts` (+10 行)

### 验证状态
- [x] lsp_diagnostics: 0 errors
- [x] npm run lint: passed
- [x] Git 提交：`a1b2c3d` feat: add password verification

### 变更摘要
- 新增 `verifyPassword()` 函数用于密码验证
- 修改 `login()` 函数调用新验证逻辑
- 添加 bcrypt 类型定义

### 影响范围
- ✅ 向后兼容
- ⚠️ 需要更新环境变量（如需）
- ❌ 无破坏性变更
```
