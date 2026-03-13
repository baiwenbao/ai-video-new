import { randomUUID } from 'crypto';
import { ErrorCode } from '@/lib/errors';
import type {
  Task,
  TaskType,
  TaskOptions,
  TaskFilter,
  TaskProgress,
  TaskStore,
  TaskWorker,
  TaskStats,
} from './types';

export class TaskManager {
  private workers = new Map<TaskType, TaskWorker>();
  private isRunning = false;
  private pollIntervalMs: number;
  private cleanupInterval?: ReturnType<typeof setInterval>;
  private pollInterval?: ReturnType<typeof setInterval>;

  constructor(
    private store: TaskStore,
    private options: {
      pollIntervalMs?: number;
      cleanupIntervalMs?: number;
      maxConcurrentTasks?: number;
    } = {}
  ) {
    this.pollIntervalMs = options.pollIntervalMs ?? 1000;
  }

  registerWorker(worker: TaskWorker): void {
    for (const type of worker.supportedTypes) {
      this.workers.set(type, worker);
    }
  }

  async submit<TInput, TOutput>(
    type: TaskType,
    input: TInput,
    options: TaskOptions = {}
  ): Promise<Task<TInput, TOutput>> {
    const task = await this.store.create<TInput, TOutput>(type, input, options);
    return task;
  }

  async get<TInput, TOutput>(id: string): Promise<Task<TInput, TOutput> | null> {
    return this.store.get<TInput, TOutput>(id);
  }

  async cancel(id: string): Promise<boolean> {
    const task = await this.store.get(id);
    if (!task) return false;

    if (task.status === 'running') {
      await this.store.update(id, { status: 'cancelled' });
      return true;
    }

    if (['pending', 'paused'].includes(task.status)) {
      await this.store.update(id, { status: 'cancelled' });
      return true;
    }

    return false;
  }

  async pause(id: string): Promise<boolean> {
    const task = await this.store.get(id);
    if (!task || task.status !== 'running') return false;

    await this.store.update(id, { status: 'paused' });
    return true;
  }

  async resume(id: string): Promise<boolean> {
    const task = await this.store.get(id);
    if (!task || task.status !== 'paused') return false;

    await this.store.update(id, { status: 'pending' });
    return true;
  }

  async retry(id: string): Promise<boolean> {
    const task = await this.store.get(id);
    if (!task || !['failed', 'timeout', 'cancelled'].includes(task.status)) {
      return false;
    }

    await this.store.update(id, {
      status: 'pending',
      retryCount: 0,
      error: undefined,
      progress: { percent: 0, step: 'pending' },
    });

    return true;
  }

  async list(filter?: TaskFilter, limit?: number): Promise<Task[]> {
    return this.store.list(filter, limit);
  }

  async getStats(): Promise<TaskStats> {
    const allTasks = await this.store.list({}, 10000);

    const byStatus: Record<string, number> = {};
    const byType: Record<string, number> = {};

    for (const task of allTasks) {
      byStatus[task.status] = (byStatus[task.status] ?? 0) + 1;
      byType[task.type] = (byType[task.type] ?? 0) + 1;
    }

    const last24h = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const failedLast24h = allTasks.filter(
      (t) => t.status === 'failed' && t.updatedAt >= last24h
    ).length;

    const completedTasks = allTasks.filter((t) => t.status === 'completed' && t.completedAt && t.startedAt);
    const totalDuration = completedTasks.reduce(
      (sum, t) => sum + (t.completedAt!.getTime() - t.startedAt!.getTime()),
      0
    );
    const averageDurationMs = completedTasks.length > 0 ? totalDuration / completedTasks.length : 0;

    return {
      total: allTasks.length,
      byStatus: byStatus as TaskStats['byStatus'],
      byType: byType as TaskStats['byType'],
      failedLast24h,
      averageDurationMs,
    };
  }

  start(): void {
    if (this.isRunning) return;

    this.isRunning = true;

    this.pollInterval = setInterval(() => {
      this.processNextTask().catch(console.error);
    }, this.pollIntervalMs);

    if (this.options.cleanupIntervalMs) {
      this.cleanupInterval = setInterval(() => {
        this.cleanup().catch(console.error);
      }, this.options.cleanupIntervalMs);
    }
  }

  stop(): void {
    this.isRunning = false;

    if (this.pollInterval) {
      clearInterval(this.pollInterval);
      this.pollInterval = undefined;
    }

    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = undefined;
    }
  }

  private async processNextTask(): Promise<void> {
    const workerId = randomUUID();
    const lockTtlMs = 60000;

    const pendingTasks = await this.store.list({ status: 'pending' }, 10);

    for (const task of pendingTasks) {
      const worker = this.workers.get(task.type);
      if (!worker) continue;

      const acquired = await this.store.acquireLock(task.id, workerId, lockTtlMs);
      if (!acquired) continue;

      try {
        await this.store.update(task.id, {
          status: 'running',
          startedAt: new Date(),
        });

        const onProgress = async (progress: TaskProgress) => {
          await this.store.update(task.id, { progress });
        };

        const output = await worker.run(task, onProgress);

        await this.store.update(task.id, {
          status: 'completed',
          output,
          completedAt: new Date(),
        });

      } catch (error) {
        const retryable = this.isRetryableError(error);
        const shouldRetry = task.retryCount < task.maxRetries && retryable;

        if (shouldRetry) {
          await this.store.update(task.id, {
            status: 'pending',
            retryCount: task.retryCount + 1,
          });
        } else {
          await this.store.update(task.id, {
            status: 'failed',
            error: {
              code: ErrorCode.UNKNOWN,
              message: error instanceof Error ? error.message : 'Unknown error',
              stack: error instanceof Error ? error.stack : undefined,
              timestamp: new Date(),
              retryable: false,
            },
          });
        }
      } finally {
        await this.store.releaseLock(task.id, workerId);
      }

      break;
    }
  }

  private isRetryableError(error: unknown): boolean {
    if (error instanceof Error) {
      const retryableCodes = ['ECONNRESET', 'ETIMEDOUT', 'ECONNREFUSED', 'ENOTFOUND'];
      if (retryableCodes.some((code) => error.message.includes(code))) {
        return true;
      }
    }
    return false;
  }

  private async cleanup(): Promise<void> {
    const timeoutThreshold = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const runningTasks = await this.store.list({ status: 'running' }, 100);

    for (const task of runningTasks) {
      if (task.startedAt && task.startedAt < timeoutThreshold) {
        await this.store.update(task.id, {
          status: 'timeout',
          error: {
            code: ErrorCode.UNKNOWN,
            message: 'Task timed out',
            timestamp: new Date(),
            retryable: false,
          },
        });
      }
    }
  }
}
