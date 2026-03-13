# src/lib - Core Libraries

Internal libraries under `src/lib/`.

## Structure

```
lib/
├── db/            # MongoDB + Mongoose (models, repositories, validators)
├── langchain/    # LangGraph agents (chains/)
├── rematch/      # Redux state (store, models/)
├── volcengine/   # 火山引擎 API wrappers
├── utils/        # Utilities (progress/)
├── errors/       # Error classes
└── task-queue/   # Task queue integration
```

## Key Modules

| Module | Purpose | Entry |
|--------|---------|-------|
| rematch | State management | `index.ts`, `models/index.ts` |
| db | Data access | `repositories/index.ts` |
| task-queue | Async tasks | `index.ts` |
| errors | Error handling | `index.ts` |

## Conventions

- Each subdir has `index.ts` barrel export
- Use `@/` alias for imports
- All exports typed (no implicit `any`)

## Anti-Patterns

- No raw MongoDB in components (use repositories)
- No side effects outside lib/ layer
