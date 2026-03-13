// TTS 相关导出
export { synthesizeSpeech } from '../tts';
export type {
  TTSParams,
  TTSResult,
  TimestampEntry,
} from '../tts';

// 批量 TTS 导出
export {
  synthesizeNarrationsBatch,
  batchSynthesize,
  type NarrationSegment,
  type BatchNarrationResult,
} from '../batch-tts';

// 工具函数导出
export { estimateTextDuration } from '../audio-utils';
