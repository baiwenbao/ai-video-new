import type { Chapter } from '@/types/domain/chapter';

/**
 * v7.1.0 - 无状态设计：通过字段检测计算章节状态
 * 
 * 字段检测规则：
 * - pending: scenes.length === 0
 * - parsed: scenes.length > 0
 * - characters_confirmed: scenes.length > 0
 * - audio_confirmed: audio.narrationPath 存在
 * - completed: assets.videoPath 存在
 * - error: error 字段存在
 */

export type ComputedChapterStatus =
  | 'pending'              // 待处理
  | 'parsed'               // 已解析
  | 'characters_confirmed' // 角色已确认
  | 'audio_confirmed'      // 音频已确认
  | 'completed'            // 已完成
  | 'error';               // 错误

/**
 * 通过字段检测计算章节状态
 */
export function computeChapterStatus(chapter: Chapter): ComputedChapterStatus {
  // 错误状态优先
  if (chapter.error) {
    return 'error';
  }

  // 已完成：视频已生成
  if (chapter.assets?.videoPath) {
    return 'completed';
  }

  // 音频已确认：旁白音频已生成
  if (chapter.audio?.narrationPath) {
    return 'audio_confirmed';
  }

  // 角色已确认 / 已解析：场景已生成
  if (chapter.scenes && chapter.scenes.length > 0) {
    return 'characters_confirmed';
  }

  // 待处理
  return 'pending';
}

/**
 * 检查章节是否在处理中（用于 UI 显示）
 * 注意：真正的处理中状态由外部 isProcessing 标记控制
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function isChapterProcessing(_chapter?: Chapter): boolean {
  // 通过字段检测，无法判断是否在处理中
  // 这个函数保留用于兼容，实际处理中状态由外部控制
  return false;
}

/**
 * 获取当前进度步骤（用于 UI 显示）
 */
export function getCurrentStep(chapter: Chapter): number {
  const status = computeChapterStatus(chapter);
  
  if (status === 'pending') return 0;
  if (status === 'parsed') return 1;
  if (status === 'characters_confirmed') return 2;
  if (status === 'audio_confirmed') return 3;
  if (status === 'completed') return 4;
  
  return 0;
}

/**
 * 获取状态的显示文本
 */
export function getStatusLabel(chapter: Chapter): string {
  const status = computeChapterStatus(chapter);
  
  const labels: Record<ComputedChapterStatus, string> = {
    pending: '待处理',
    parsed: '已解析',
    characters_confirmed: '角色已确认',
    audio_confirmed: '音频已确认',
    completed: '完成',
    error: '错误',
  };
  
  return labels[status];
}

/**
 * 获取状态的颜色样式
 */
export function getStatusColorClass(chapter: Chapter): string {
  const status = computeChapterStatus(chapter);
  
  const colors: Record<ComputedChapterStatus, string> = {
    pending: 'text-gray-400',
    parsed: 'text-blue-400',
    characters_confirmed: 'text-green-400',
    audio_confirmed: 'text-green-500',
    completed: 'text-green-600',
    error: 'text-red-400',
  };
  
  return colors[status];
}
