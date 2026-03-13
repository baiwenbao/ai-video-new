// 重新导出 domain 类型，统一类型定义
export type {
  ChapterStatus,
  ParseStepName,
  ParseStepStatus,
  ParseStep,
  ParseProgress,
  ProcessStepName,
  PendingNarration,
  Chapter,
  ChapterAudio,
  ChapterAssets,
  ChapterTimeline,
  ChapterError,
  ChapterCreateInput,
  ChapterUpdateInput,
  ChapterCreateResult,
  ChapterParseResult,
} from './domain/chapter';

export {
  createInitialParseProgress,
  getParseStepLabel,
} from './domain/chapter';

// 向后兼容别名
export type ChapterInput = import('./domain/chapter').ChapterCreateInput;
