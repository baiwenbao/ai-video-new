import { randomUUID } from 'crypto';
import type {
  Task,
  TaskType,
  TaskOptions,
  TaskFilter,
  TaskStore,
} from '../types';

export class MemoryTaskStore implements TaskStore {
  private tasks = new Map<string, Task>();
  private locks = new Map<string, { token: string; expiresAt: Date }>();

  async create<TInput, TOutput>(
    type: TaskType,
    input: TInput,
    options: TaskOptions = {}
  ): Promise<Task<TInput, TOutput>> {
    const now = new Date();
    const task: Task<TInput, TOutput> = {
      id: randomUUID(),
      type,
      status: 'pending',
      input,
      progress: {
        percent: 0,
        step: 'pending',
      },
      createdAt: now,
      updatedAt: now,
      retryCount: 0,
      maxRetries: options.maxRetries ?? 3,
      timeoutMs: options.timeoutMs ?? 30 * 60 * 1000,
      priority: options.priority ?? 0,
      metadata: options.metadata,
    };

    this.tasks.set(task.id, task as Task);
    return task;
  }

  async get<TInput, TOutput>(id: string): Promise<Task<TInput, TOutput> | null> {
    const task = this.tasks.get(id);
    return task ? (task as Task<TInput, TOutput>) : null;
  }

  async update<TInput, TOutput>(
    id: string,
    updates: Partial<Task<TInput, TOutput>>
  ): Promise<Task<TInput, TOutput>> {
    const task = this.tasks.get(id);
    if (!task) {
      throw new Error(`Task not found: ${id}`);
    }

    const updated = {
      ...task,
      ...updates,
      updatedAt: new Date(),
    } as Task<TInput, TOutput>;

    this.tasks.set(id, updated as Task);
    return updated;
  }

  async list(filter: TaskFilter = {}, limit = 100): Promise<Task[]> {
    let tasks = Array.from(this.tasks.values());

    if (filter.type) {
      tasks = tasks.filter((t) => t.type === filter.type);
    }

    if (filter.status) {
      const statuses = Array.isArray(filter.status) ? filter.status : [filter.status];
      tasks = tasks.filter((t) => statuses.includes(t.status));
    }

    if (filter.workerId) {
      tasks = tasks.filter((t) => t.workerId === filter.workerId);
    }

    if (filter.createdBefore) {
      tasks = tasks.filter((t) => t.createdAt < filter.createdBefore!);
    }

    if (filter.createdAfter) {
      tasks = tasks.filter((t) => t.createdAt > filter.createdAfter!);
    }

    return tasks.slice(0, limit);
  }

  async delete(id: string): Promise<void> {
    this.tasks.delete(id);
    this.locks.delete(id);
  }

  async acquireLock(id: string, workerId: string, ttlMs: number): Promise<boolean> {
    const task = this.tasks.get(id);
    if (!task) return false;

    const lock = this.locks.get(id);
    if (lock && lock.expiresAt > new Date()) {
      return false;
    }

    const token = randomUUID();
    this.locks.set(id, {
      token,
      expiresAt: new Date(Date.now() + ttlMs),
    });

    task.workerId = workerId;
    return true;
  }

  async releaseLock(id: string, workerId: string): Promise<void> {
    const task = this.tasks.get(id);
    if (task && task.workerId === workerId) {
      delete task.workerId;
    }
    this.locks.delete(id);
  }
}

export const memoryTaskStore = new MemoryTaskStore();
