# PasAI 漫解说

> **版本**: 2.0.0  
> **最后更新**: 2026-02-26

全自动化漫解说视频生成系统，将小说文案自动转换为精美的漫解说风格视频。

## ✨ 核心功能

- 📝 **智能文案解析** - LangChain 驱动的分镜自动拆分
- 🎨 **高质量生图** - 火山引擎 Seedream 4.0 文生图
- 🎬 **动态视频生成** - Seedance 1.0 Pro Fast 图生视频
- 🔊 **专业语音合成** - 火山引擎 TTS 旁白与角色配音
- 🎥 **自动视频合成** - FFmpeg 一键合成最终视频
- 📚 **多章节支持** - 批量上传多章节，自动合并处理
- 🎭 **角色一致性** - 跨章节保持角色视觉特征统一

## 🛠 技术栈

| 类别 | 技术 | 版本 |
|------|------|------|
| 前端/后端 | Next.js | 16.1.6 |
| 编程语言 | TypeScript | 5.x |
| UI 库 | React | 19.2.3 |
| 状态管理 | Rematch | 2.2.0 |
| 数据库 | MongoDB + Mongoose | 9.2.1 |
| AI 编排 | LangChain.js + LangGraph | 1.2.24 |
| 文生图 | 火山引擎 Seedream 4.0 | - |
| 图生视频 | 火山引擎 Seedance 1.0 Pro Fast | - |
| 语音合成 | 火山引擎 TTS API | - |
| 视频合成 | FFmpeg | 6.x |

## 📚 文档导航

| 文档 | 说明 |
|------|------|
| [📖 项目开发总览](./docs/00-项目开发总览.md) | **入口文档**，了解项目全貌 |
| [🏗 架构设计](./docs/PasAI-漫解说架构设计.md) | 系统架构、数据结构、工作流 |
| [🛠 开发环境配置](./docs/10-开发环境配置指南.md) | 环境搭建、工具安装 |
| [📝 AI 开发流程规范](./docs/09-AI 开发流程规范.md) | 使用 AI Agent 开发的完整流程 |
| [🔧 Skills 使用规范](./docs/13-NextJS-Skills 补充规范.md) | Qwen Code Skills 加载规范 |

**完整文档列表**: 见 [docs/README.md](./docs/README.md)

## 🚀 快速开始

### 1. 环境要求

| 软件 | 最低版本 | 推荐版本 |
|------|---------|---------|
| Node.js | 18.x | 20.x |
| MongoDB | 6.x | 7.x |
| FFmpeg | 6.x | 7.x |

### 2. 安装依赖

```bash
npm install
```

### 3. 配置环境变量

```bash
cp .env.example .env.local
```

编辑 `.env.local` 填入你的配置：

```env
# MongoDB
MONGODB_URI=mongodb://localhost:27017/pasai

# 火山引擎 API
VOLCENGINE_API_KEY=your_volcengine_api_key
VOLCENGINE_TTS_API_KEY=your_tts_api_key
VOLCENGINE_TTS_APP_ID=your_tts_app_id

# LLM (可选，用于文案解析)
OPENAI_API_KEY=your_openai_api_key
# 或火山方舟（推荐，国内访问更快）
ARK_API_KEY=your_ark_api_key
```

### 4. 启动开发服务器

```bash
npm run dev
```

访问 [http://localhost:3000](http://localhost:3000)

**详细配置指南**: [开发环境配置指南](./docs/10-开发环境配置指南.md)

## 📖 核心工作流

### 章节处理流程

```
小说文案 → LangChain 解析 → 分镜结构 + 角色提取 + 环境提取
                ↓
        生成角色参考图 + 同步生成环境参考图 ← 新增
                ↓
        批量 TTS 旁白合成（带时间戳）
                ↓
        分镜处理循环：
          - TTS 角色对白
          - Seedream 生图（注入角色 + 环境参考图）
          - Seedance 图生视频
                ↓
        章节时间线计算
                ↓
        FFmpeg 合成章节视频
```

### 多章节处理

```
上传多章节文件 → 全局角色库建立 → 按序处理各章 → 合并最终视频
```

**详细工作流**: [架构设计文档](./docs/PasAI-漫解说架构设计.md#核心工作流)

## 🎯 开发原则

| 原则 | 说明 |
|------|------|
| **数据先行** | 先生成 Golden JSON，再异步生成素材 |
| **物理时长** | 音频时长通过生成的 .mp3 文件获取 |
| **旁白主轴** | 画面切换对齐旁白开始时间点 |
| **呼吸感** | 每镜头预留 300ms buffer_time |
| **角色一致性** | LangChain 阶段建立角色库，继承视觉特征 |
| **文档驱动** | 修改代码前必须先更新文档 |

## 📁 项目结构

```
ai-video/
├── docs/                  # 📘 项目文档（修改前请先读文档）
│   ├── 00-项目开发总览.md      ← 入口文档
│   ├── PasAI-漫解说架构设计.md  ← 架构设计
│   ├── 01-项目目录结构.md
│   ├── 02-NextJS-TypeScript 规范.md
│   ├── 03-LangChain-LangGraph 规范.md
│   ├── 04-MongoDB-Mongoose 规范.md
│   ├── 05-Rematch 状态管理.md
│   ├── 06-火山引擎 API 集成规范.md
│   ├── 07-CodeReview 检查点.md
│   ├── 08-Git 开发流程规范.md
│   ├── 09-AI 开发流程规范.md
│   ├── 10-开发环境配置指南.md
│   ├── 11-章节处理流程更新.md
│   ├── 12-前端状态管理和 API 请求规范.md
│   ├── 13-NextJS-Skills 补充规范.md
│   └── 14-自动技能加载机制实现方案.md
│
├── src/
│   ├── app/                 # Next.js App Router（路由）
│   ├── components/          # React 组件
│   ├── lib/                 # 核心库
│   │   ├── db/             # 数据库（Schema、Repository）
│   │   ├── langchain/      # AI 编排（LangGraph）
│   │   ├── rematch/        # 状态管理（Rematch Models）
│   │   ├── volcengine/     # 火山引擎 API
│   │   ├── services/       # 业务服务（ChapterProcessor、Render）
│   │   └── utils/          # 工具函数
│   ├── hooks/               # 自定义 Hooks
│   ├── types/               # TypeScript 类型定义
│   └── storage/             # 本地存储
│
├── tests/                   # 测试（E2E、Unit）
├── .qwen/                   # Qwen Code 配置（Skills）
└── package.json
```

## 🔧 常用命令

```bash
# 开发
npm run dev              # 启动开发服务器
npm run build            # 生产构建
npm run start            # 生产模式运行

# 代码质量
npm run lint             # ESLint 检查
npm run type-check       # TypeScript 类型检查

# 测试
npm run test             # Vitest 单元测试
npm run test:e2e         # Playwright E2E 测试
npm run test:ui          # Playwright UI 模式
npm run test:report      # 查看测试报告

# 调试
mongosh --eval "db.adminCommand('ping')"  # 检查 MongoDB 连接
npx tsc --noEmit                          # 类型检查
```

## 📄 License

MIT

## 🔗 相关链接

- [GitHub 仓库](https://github.com/your-org/pasai)
- [问题反馈](https://github.com/your-org/pasai/issues)
- [讨论区](https://github.com/your-org/pasai/discussions)

---

**开发前必读**: [docs/00-项目开发总览.md](./docs/00-项目开发总览.md)
