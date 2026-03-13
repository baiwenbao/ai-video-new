# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Quick Start

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Run tests
npm run test              # Vitest unit tests
npm run test:e2e          # Playwright E2E tests
npm run test:ui           # Playwright UI mode
npm run test:report       # Show test report

# Lint and type check
npm run lint
npx tsc --noEmit
```

## Architecture Overview

**PasAI** is a full-stack automated video generation system that converts novel text into manga-style解说 videos using Next.js 16, LangChain, and VolcEngine APIs.

### Tech Stack

| Layer | Technology | Version |
|-------|------------|---------|
| Framework | Next.js (App Router) | 16.1.6 |
| Language | TypeScript | 5.x |
| UI | React + Tailwind CSS | 19.2.3 / 4.1.18 |
| State | Rematch | 2.2.0 |
| Database | MongoDB + Mongoose | 9.2.1 |
| AI Orchestration | LangChain + LangGraph | 1.2.24 |
| Image Generation | VolcEngine Seedream 4.0 | - |
| Video Generation | VolcEngine Seedance 1.0 Pro | - |
| TTS | VolcEngine TTS API | - |
| Video Composition | FFmpeg | 7.x |

### Core Architecture

```
┌─────────────────────────────────────────────────────────┐
│                    Frontend (React 19)                   │
│  Components / Hooks / Rematch State Management           │
├─────────────────────────────────────────────────────────┤
│                    API Layer (Next.js)                   │
│  /api/projects /api/chapters /api/scenes /api/render    │
├─────────────────────────────────────────────────────────┤
│                 Business Logic (Services)                │
│  ChapterProcessor / RenderService / VolcEngine API       │
├─────────────────────────────────────────────────────────┤
│                   Data Layer (Repository)                │
│  ProjectRepo / ChapterRepo / SceneRepo / StyleRepo       │
├─────────────────────────────────────────────────────────┤
│                    MongoDB Database                      │
│  Project / Chapter / Scene / Scene                       │
└─────────────────────────────────────────────────────────┘
```

### Key Directories

```
src/
├── app/                 # Next.js App Router (routes + API)
│   ├── api/             # API endpoints
│   └── project/[id]/    # Project editor page
├── components/          # React components
├── hooks/               # Custom React hooks
├── lib/                 # Core business logic
│   ├── db/              # Database (models, repositories, validators)
│   ├── rematch/         # State management (models)
│   ├── services/        # Business services
│   │   └── chapterProcessor/  # Chapter processing pipeline
│   │   └── render/            # Video rendering service
│   └── volcengine/      # VolcEngine API client
└── types/               # TypeScript type definitions
```

## Core Workflows

### Chapter Processing Pipeline

1. **Parse** - LangChain parses novel text into scenes + characters + environments
2. **Generate Characters** - Create character reference images with visual consistency
3. **Generate Environments** - Create environment reference images
4. **TTS Synthesis** - Generate narration audio with timestamps
5. **Process Scenes** - Auto-generate images → videos → timeline (field-detection based)
6. **Render Video** - FFmpeg composes final chapter video

### State Machine (ChapterStatus)

```
pending → parsing → parsed → preparing_characters → preparing_narration
→ generating_images → generating_videos → rendering → completed
```

## Development Conventions

### TypeScript

- **Strict mode enabled**: `strict`, `noImplicitAny`, `strictNullChecks`
- **Path alias**: `@/*` → `./src/*`
- **No `any` type**: Use `unknown` + type guards instead
- **No `@ts-ignore`**: Fix type errors properly

### Repository Pattern

All database operations go through repositories, never use Mongoose models directly:

```typescript
// ✅ Correct
import { projectRepository } from '@/lib/db/repositories';
const project = await projectRepository.findById(id);

// ❌ Wrong
import { Project } from '@/lib/db/models/Project';
const project = await Project.findById(id);
```

### API Response Format

All API endpoints must return `ApiResponse<T>` format:

```typescript
import { NextResponse } from 'next/server';
import type { ApiResponse } from '@/types/api';

export async function GET(): Promise<NextResponse<ApiResponse<Project[]>>> {
  const data = await projectRepository.findAll();
  return NextResponse.json({ success: true, data });
}
```

### Error Handling

Use `AppError` for consistent error handling:

```typescript
import { AppError, ErrorCode } from '@/lib/errors';

if (!project) {
  throw new AppError('Project not found', ErrorCode.PROJECT_NOT_FOUND, 404);
}
```

### Rematch State Management

```typescript
// Model structure
export const project = createModel<RootModel>()({
  name: 'project',
  state: { list: [], current: null, loading: false, error: null } as ProjectState,
  reducers: {
    setList(state, payload: Project[]) { ... },
  },
  effects: {
    async fetchChapter(payload: string, rootState) { ... },
  },
});
```

## Environment Variables

Required in `.env.local`:

```bash
# MongoDB
MONGODB_URI=mongodb://localhost:27017/pasai

# VolcEngine API
VOLCENGINE_API_KEY=your_api_key
VOLCENGINE_TTS_API_KEY=your_tts_key
VOLCENGINE_TTS_APP_ID=your_tts_app_id

# LLM (optional, for text parsing)
OPENAI_API_KEY=your_openai_key
# or VolcEngine Ark (recommended for China)
ARK_API_KEY=your_ark_key
```

## Testing

### Vitest (Unit Tests)

```bash
npm run test                    # Run all tests
npm run test -- --watch         # Watch mode
npm run test -- src/lib/foo.test.ts  # Single test file
```

Test files: `src/**/*.test.ts`, `src/**/*.test.tsx`

### Playwright (E2E Tests)

```bash
npm run test:e2e                # Run E2E tests
npm run test:ui                 # Open Playwright UI
npm run test:report             # Show HTML report
```

Test files: `tests/**/*.e2e.ts` (E2E), `tests/**/*.spec.ts` (unit)

## Documentation

All development docs are in `docs/`:

| Doc | Purpose |
|-----|---------|
| [docs/00-项目开发总览.md](./docs/00-项目开发总览.md) | Project overview (entry point) |
| [docs/PasAI-漫解说架构设计.md](./docs/PasAI-漫解说架构设计.md) | System architecture |
| [docs/02-NextJS-TypeScript 规范.md](./docs/02-NextJS-TypeScript 规范.md) | TypeScript conventions |
| [docs/03-LangChain-LangGraph 规范.md](./docs/03-LangChain-LangGraph 规范.md) | AI orchestration |
| [docs/04-MongoDB-Mongoose 规范.md](./docs/04-MongoDB-Mongoose 规范.md) | Database patterns |
| [docs/05-Rematch 状态管理.md](./docs/05-Rematch 状态管理.md) | State management |
| [docs/06-火山引擎 API 集成规范.md](./docs/06-火山引擎 API 集成规范.md) | VolcEngine integration |
| [docs/07-CodeReview 检查点.md](./docs/07-CodeReview 检查点.md) | Code review checklist |
| [docs/09-AI 开发流程规范.md](./docs/09-AI 开发流程规范.md) | AI agent development flow |
| [docs/13-NextJS-Skills 补充规范.md](./docs/13-NextJS-Skills 补充规范.md) | Skills loading conventions |

## Key Design Principles

1. **Document-Driven Development**: Update docs before modifying code
2. **Field-Based State Detection**: Progress calculated from data fields, not state flags
3. **Stateless Design**: Maximize idempotency, minimize state coupling
4. **Repository Pattern**: All DB access through repositories
5. **ApiResponse Wrapper**: Consistent API response format
6. **Visual Consistency**: Character reference images ensure cross-chapter consistency

## Common Operations

### Debug MongoDB Connection

```bash
mongosh --eval "db.adminCommand('ping')"
```

### Type Check

```bash
npx tsc --noEmit
```

### View Recent Commits

```bash
git log --oneline -10
```

## Skills System (Qwen Code)

This project uses a Skills system to extend AI capabilities. Key skills:

| Skill | Purpose |
|-------|---------|
| `nextjs-common` | General conventions (always load) |
| `nextjs-api` | API route development |
| `nextjs-component` | React component development |
| `mongodb-repo` | MongoDB + Repository pattern |
| `rematch-model` | Rematch state management |
| `langchain-agent` | LangGraph agent development |

**Rule**: Always load corresponding skills when modifying code. Example:

```typescript
task(
  load_skills: ['nextjs-api', 'nextjs-common', 'mongodb-repo'],
  prompt: "Create project CRUD API..."
)
```
