# Git 开发流程规范

## 📋 工作流程

### 1. 开始新功能/修复

```bash
# 确保在 main 分支并更新
git checkout main
git pull origin main

# 创建新分支（使用语义化命名）
git checkout -b feature/add-tts-support    # 新功能
git checkout -b fix/audio-export-bug      # Bug 修复
git checkout -b refactor/video-service    # 重构
```

### 2. 开发流程

```bash
# 查看当前状态
git status

# 查看变更内容
git diff

# 添加变更到暂存区
git add src/lib/volcengine/tts.ts          # 添加单个文件
git add src/components/                    # 添加整个目录
git add .                                  # 添加所有变更（谨慎使用）
```

### 3. 提交规范（Conventional Commits）

**格式：**
```
<type>(<scope>): <subject>

<body>

<footer>
```

**Type 类型：**
- `feat`: 新功能
- `fix`: Bug 修复
- `docs`: 文档更新
- `style`: 代码格式（不影响功能）
- `refactor`: 重构（非新功能、非 Bug 修复）
- `test`: 测试相关
- `chore`: 构建过程或辅助工具变动

**示例：**
```bash
# 简单提交
git commit -m "feat(tts): 添加火山引擎 TTS 支持"

# 完整提交
git commit -m "feat(tts): 添加火山引擎 TTS 支持

- 实现 TTS 音频生成 API
- 添加时间戳返回功能
- 支持多种音色选择

Closes #123"
```

### 4. 推送分支

```bash
# 首次推送（设置上游分支）
git push -u origin feature/add-tts-support

# 后续推送
git push
```

### 5. 创建 Pull Request

1. 访问 GitHub 项目页面
2. 点击 "Compare & pull request"
3. 填写 PR 信息：
   - **标题**: 使用 commit message 的 subject
   - **描述**: 参考 PR 模板
4. 选择 Reviewer
5. 提交 PR

### 6. Code Review 流程

**提交 PR 前自查：**
```bash
# TypeScript 编译检查
npm run build

# ESLint 检查
npm run lint

# 类型检查
lsp_diagnostics  # 在编辑器中运行
```

**Reviewer 检查点：**
- [ ] 类型安全（无 `any`、`as any`）
- [ ] 遵循项目规范（docs/编码规范.md）
- [ ] 代码测试覆盖
- [ ] 性能影响评估
- [ ] 向后兼容性

### 7. 合并 PR

**Review 通过后：**
```bash
# 切换到 main 分支
git checkout main
git pull origin main

# 合并 PR（GitHub 网页操作）
# 选择 "Squash and merge" 或 "Rebase and merge"

# 删除已合并的分支（GitHub 网页或本地）
git branch -d feature/add-tts-support
git push origin --delete feature/add-tts-support
```

---

## 🔄 常见场景

### 场景 1：同步主分支代码

```bash
# 在功能分支上
git checkout feature/add-tts-support

# 获取最新 main 分支代码
git fetch origin main

# 变基到最新 main（推荐）
git rebase origin/main

# 或合并（会产生合并记录）
git merge origin/main

# 推送（如果 rebase 需要 force push）
git push -f origin feature/add-tts-support
```

### 场景 2：撤销提交

```bash
# 撤销最后一次提交（保留更改）
git reset --soft HEAD~1

# 撤销最后一次提交（丢弃更改）
git reset --hard HEAD~1

# 撤销已推送的提交（谨慎使用）
git revert HEAD
git push origin main
```

### 场景 3：暂存当前工作

```bash
# 暂存当前更改
git stash save "WIP: TTS 功能开发中"

# 查看暂存列表
git stash list

# 恢复暂存
git stash pop

# 恢复特定暂存
git stash apply stash@{1}
```

### 场景 4：查看历史记录

```bash
# 查看提交历史
git log --oneline --graph

# 查看文件历史
git log --follow src/lib/tts.ts

# 查看具体提交内容
git show abc1234

# 查找包含特定内容的提交
git log -S "TTS" --oneline
```

---

## ⚠️ 注意事项

### 禁止操作 ❌
- **禁止** 在 main 分支直接提交
- **禁止** 使用 `git push -f` 强制推送到 main
- **禁止** 提交敏感信息（API Key、密码等）
- **禁止** 使用 `any` 类型（使用具体类型或 `unknown`）

### 推荐操作 ✅
- **推荐** 小步提交，频繁推送
- **推荐** 使用语义化的分支命名
- **推荐** 提交前运行测试和 lint
- **推荐** 使用 `git rebase` 保持历史清晰

---

## 🛠️ OpenCode 集成

### 在 OpenCode 中使用 Git

```
# 让 OpenCode 帮助提交
/git commit -m "feat: 添加新功能"

# 查看状态
/git status

# 创建分支
/git checkout -b feature/new-feature
```

### 使用 Git Master Skill

在任何代码修改任务中，**必须加载 git-master skill**：

```typescript
task(
  category="quick",
  load_skills=["git-master"],
  prompt="提交当前更改并推送到远程",
  run_in_background=false
)
```

---

## 📚 参考资料

- [Conventional Commits 规范](https://www.conventionalcommits.org/)
- [Git Flow 工作流](https://nvie.com/posts/a-successful-git-branching-model/)
- [项目 Code Review 检查点](docs/07-CodeReview检查点.md)
