'use client';

import type { Chapter } from '@/types/domain/chapter';
import { computeChapterStatus } from '@/lib/utils/chapterState';

interface StatusBadgeProps {
  chapter?: Chapter;
}

/**
 * 状态映射表（v7.1.0 - 基于字段检测的无状态设计）
 */
const STATUS_MAP: Record<string, { text: string; bg: string; color: string }> = {
  pending: { text: '待处理', bg: 'rgba(255, 204, 0, 0.15)', color: '#ffcc00' },
  parsed: { text: '已解析', bg: 'rgba(52, 199, 89, 0.15)', color: '#34c759' },
  characters_confirmed: { text: '角色已确认', bg: 'rgba(52, 199, 89, 0.15)', color: '#34c759' },
  audio_confirmed: { text: '音频已确认', bg: 'rgba(52, 199, 89, 0.15)', color: '#34c759' },
  completed: { text: '已完成', bg: 'rgba(52, 199, 89, 0.15)', color: '#34c759' },
  error: { text: '失败', bg: 'rgba(255, 69, 58, 0.15)', color: '#ff453a' },
};

export function StatusBadge({ chapter }: StatusBadgeProps) {
  const defaultStyle = { bg: 'var(--bg-tertiary)', color: 'var(--text-muted)' };
  
  // v7.1.0: 通过字段检测计算状态
  const status = chapter ? computeChapterStatus(chapter) : 'pending';
  const style = STATUS_MAP[status] || defaultStyle;

  return (
    <span className="px-3 py-1 rounded-full text-xs font-medium" style={{ background: style.bg, color: style.color }}>
      {STATUS_MAP[status]?.text || '草稿'}
    </span>
  );
}

export function getStatusStyle(status?: string) {
  return STATUS_MAP[status || ''] || { bg: 'var(--bg-tertiary)', color: 'var(--text-muted)' };
}

/**
 * 检查章节是否在处理中
 * v7.1.0: 不再通过状态判断，由外部 isProcessing 标记控制
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function isChapterProcessing(_status?: string) {
  return false;
}

/**
 * 检查章节是否待确认
 * v7.1.0: 移除，不再有待确认状态
 */
export function isChapterPending(): boolean {
  return false;
}

/**
 * 获取当前步骤（用于进度显示）
 * v7.1.0: 简化步骤，基于字段检测
 */
export function getCurrentStep(status?: string): number {
  if (!status || status === 'pending') return 0;
  if (status === 'parsed') return 1;
  if (status === 'characters_confirmed') return 2;
  if (status === 'audio_confirmed') return 3;
  if (status === 'completed') return 4;
  return 0;
}
