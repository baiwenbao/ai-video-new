/**
 * 任务队列类型定义
 */

import { ErrorCode } from '@/lib/errors';

/**
 * 任务类型
 */
export type TaskType =
  | 'chapter_process'
  | 'video_generate'
  | 'audio_synthesize'
  | 'scene_generate'
  | 'image_generate';

/**
 * 任务状态
 */
export type TaskStatus =
  | 'pending'
  | 'running'
  | 'paused'
  | 'completed'
  | 'failed'
  | 'cancelled'
  | 'timeout';

/**
 * 任务错误信息
 */
export interface TaskError {
  code: ErrorCode;
  message: string;
  stack?: string;
  timestamp: Date;
  retryable: boolean;
}

/**
 * 任务配置选项
 */
export interface TaskOptions {
  timeoutMs?: number;
  maxRetries?: number;
  priority?: number;
  metadata?: Record<string, unknown>;
}

/**
 * 任务进度更新
 */
export interface TaskProgress {
  percent: number;
  step: string;
  message?: string;
  metadata?: Record<string, unknown>;
}

/**
 * 任务实体
 */
export interface Task<TInput = unknown, TOutput = unknown> {
  id: string;
  type: TaskType;
  status: TaskStatus;
  input: TInput;
  output?: TOutput;
  error?: TaskError;
  progress: TaskProgress;
  createdAt: Date;
  updatedAt: Date;
  startedAt?: Date;
  completedAt?: Date;
  retryCount: number;
  maxRetries: number;
  timeoutMs: number;
  priority: number;
  metadata?: Record<string, unknown>;
  workerId?: string;
}

/**
 * 任务过滤器
 */
export interface TaskFilter {
  type?: TaskType;
  status?: TaskStatus | TaskStatus[];
  workerId?: string;
  createdBefore?: Date;
  createdAfter?: Date;
}

/**
 * 任务存储接口
 */
export interface TaskStore {
  create<TInput, TOutput>(
    type: TaskType,
    input: TInput,
    options?: TaskOptions
  ): Promise<Task<TInput, TOutput>>;

  get<TInput, TOutput>(id: string): Promise<Task<TInput, TOutput> | null>;

  update<TInput, TOutput>(
    id: string,
    updates: Partial<Task<TInput, TOutput>>
  ): Promise<Task<TInput, TOutput>>;

  list(filter?: TaskFilter, limit?: number): Promise<Task[]>;

  delete(id: string): Promise<void>;

  acquireLock(id: string, workerId: string, ttlMs: number): Promise<boolean>;

  releaseLock(id: string, workerId: string): Promise<void>;
}

/**
 * 任务工作器接口
 */
export interface TaskWorker {
  id: string;
  supportedTypes: TaskType[];
  run<TInput, TOutput>(
    task: Task<TInput, TOutput>,
    onProgress: (progress: TaskProgress) => Promise<void>
  ): Promise<TOutput>;
}

/**
 * 任务管理器配置
 */
export interface TaskManagerConfig {
  defaultTimeoutMs?: number;
  defaultMaxRetries?: number;
  cleanupIntervalMs?: number;
  maxConcurrentTasks?: number;
}

/**
 * 任务统计
 */
export interface TaskStats {
  total: number;
  byStatus: Record<TaskStatus, number>;
  byType: Record<TaskType, number>;
  failedLast24h: number;
  averageDurationMs: number;
}
