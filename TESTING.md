# 章节视频生成全流程测试文档

## 测试目标

验证从章节文本到视频生成的完整流程，使用最小化 token 消耗配置。

## 测试项目

- **项目 ID**: `69a26c261bc1a41578b96ade`
- **章节 ID**: `chapter_1772252198852_0`
- **章节名称**: 逆天 2 - 第 1 章

## 测试配置

### 环境变量（.env.local）

```bash
# 测试模式 - 节省 token
TEST_MODE=true

# LLM 参数 - 保守配置
LLM_TEMPERATURE=0.1        # 最低创造性，最省 token
LLM_TOP_P=0.5              # 保守采样
LLM_MAX_TOKENS=1024        # 限制输出长度

# 提示词长度限制
MAX_SCENE_DESCRIPTION_LENGTH=300    # 缩短场景描述
MAX_CHARACTER_DESCRIPTION_LENGTH=500
MAX_CHAPTER_INPUT_LENGTH=5000

# 生成数量限制
MAX_VIRAL_SCENES_PER_CHAPTER=2     # 减少名场面生成
MAX_HOOKS_PER_CHAPTER=1            # 减少钩子生成
```

## 测试流程

### 1. 解析章节生成场景

```bash
POST /api/chapters/[id]/parse
{
  "projectId": "69a26c261bc1a41578b96ade"
}
```

**预期结果**:
- 生成 2-5 个场景
- 每个场景包含 visual.prompt
- 返回新角色和新环境列表

### 2. 处理场景（生成图片）

```bash
POST /api/chapters/[id]/scenes
{
  "projectId": "69a26c261bc1a41578b96ade",
  "generateImages": true,
  "generateVideos": false
}
```

**预期结果**:
- 启动图片生成流程
- 每个场景生成 assets.imageUrl

### 3. 等待图片生成

轮询项目状态，直到 80% 的场景有图片：

```bash
GET /api/projects/[id]
```

检查字段：`chapters[0].scenes[].assets.imageUrl`

### 4. 验证结果

```json
{
  "sceneCount": 3,
  "scenesWithImages": 3,
  "success": true
}
```

## 运行测试

### 方法 1: Bash 脚本

```bash
cd .worktrees/viral-optimization
./test-video-pipeline.sh
```

### 方法 2: Vitest 测试

```bash
npm test -- --run src/lib/__tests__/chapter-video-pipeline.test.ts
```

## 测试检查点

### ✅ 成功标准

1. **解析成功**: 生成至少 1 个场景
2. **数据结构**: 每个场景有 id, order, visual.prompt
3. **图片生成**: 50% 以上的场景有 imageUrl
4. **API 响应**: 所有 API 返回 success: true

### ⚠️ 允许失败

- 角色基准图生成（可选功能）
- 视频生成（测试模式不启用）
- 部分场景图片生成（允许 50% 失败率）

## 常见问题

### Q1: 解析章节失败

**原因**: 章节内容为空或格式错误

**解决**: 检查章节内容是否包含有效的小说文本

### Q2: 图片生成超时

**原因**: 火山引擎 API 响应慢或并发限制

**解决**: 
- 增加 MAX_WAIT 时间
- 减少 SCENES_PER_IMAGE_COUNT

### Q3: Token 消耗过高

**优化**:
```bash
# 降低 LLM 参数
LLM_TEMPERATURE=0.1
LLM_MAX_TOKENS=512

# 减少生成数量
MAX_VIRAL_SCENES_PER_CHAPTER=1
MAX_HOOKS_PER_CHAPTER=1
```

## Token 消耗估算

### 测试模式（最小化）

| 步骤 | 输入 Token | 输出 Token | 总计 |
|------|-----------|-----------|------|
| 章节解析 | ~1000 | ~500 | ~1500 |
| 场景图片 (x3) | ~300 | ~100 | ~1200 |
| **总计** | | | **~2700** |

### 生产模式

| 步骤 | 输入 Token | 输出 Token | 总计 |
|------|-----------|-----------|------|
| 章节解析 | ~2000 | ~2000 | ~4000 |
| 名场面生成 (x5) | ~500 | ~1000 | ~7500 |
| 场景图片 (x5) | ~500 | ~200 | ~3500 |
| **总计** | | | **~15000** |

## 监控指标

### 性能指标

- 解析时间：< 30 秒
- 图片生成时间：< 60 秒/场景
- 总耗时：< 5 分钟

### 质量指标

- 场景数量：2-5 个/章
- 图片生成成功率：> 80%
- 角色一致性：通过视觉检查

## 下一步

测试通过后，可以：

1. 启用视频生成 (`generateVideos: true`)
2. 增加 token 预算提高质量
3. 批量测试多个章节
