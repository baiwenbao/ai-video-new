import { Schema, model, type Document, type Model } from 'mongoose';
import { randomUUID } from 'crypto';
import type {
  Task,
  TaskType,
  TaskStatus,
  TaskError,
  TaskOptions,
  TaskFilter,
  TaskStore,
} from '../types';

interface TaskDocument extends Document {
  id: string;
  type: TaskType;
  status: TaskStatus;
  input: unknown;
  output?: unknown;
  error?: TaskError;
  progress: {
    percent: number;
    step: string;
    message?: string;
    metadata?: Record<string, unknown>;
  };
  retryCount: number;
  maxRetries: number;
  timeoutMs: number;
  priority: number;
  metadata?: Record<string, unknown>;
  workerId?: string;
  lockToken?: string;
  lockExpiresAt?: Date;
  createdAt: Date;
  updatedAt: Date;
  startedAt?: Date;
  completedAt?: Date;
}

const TaskErrorSchema = new Schema<TaskError>(
  {
    code: { type: String, required: true },
    message: { type: String, required: true },
    stack: { type: String },
    timestamp: { type: Date, required: true },
    retryable: { type: Boolean, default: false },
  },
  { _id: false }
);

const TaskSchema = new Schema<TaskDocument>(
  {
    id: {
      type: String,
      required: true,
      unique: true,
      index: true,
      default: () => randomUUID(),
    },
    type: {
      type: String,
      required: true,
      enum: ['chapter_process', 'video_generate', 'audio_synthesize', 'scene_generate', 'image_generate'],
    },
    status: {
      type: String,
      required: true,
      enum: ['pending', 'running', 'paused', 'completed', 'failed', 'cancelled', 'timeout'],
      default: 'pending',
      index: true,
    },
    input: {
      type: Schema.Types.Mixed,
      required: true,
    },
    output: {
      type: Schema.Types.Mixed,
    },
    error: {
      type: TaskErrorSchema,
    },
    progress: {
      percent: { type: Number, default: 0 },
      step: { type: String, default: 'pending' },
      message: { type: String },
      metadata: { type: Schema.Types.Mixed },
    },
    retryCount: {
      type: Number,
      default: 0,
    },
    maxRetries: {
      type: Number,
      default: 3,
    },
    timeoutMs: {
      type: Number,
      default: 30 * 60 * 1000,
    },
    priority: {
      type: Number,
      default: 0,
    },
    metadata: {
      type: Schema.Types.Mixed,
    },
    workerId: {
      type: String,
      index: true,
    },
    lockToken: {
      type: String,
      index: true,
    },
    lockExpiresAt: {
      type: Date,
      index: true,
    },
    startedAt: {
      type: Date,
    },
    completedAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
    collection: 'tasks',
  }
);

TaskSchema.index({ status: 1, priority: -1, createdAt: 1 });
TaskSchema.index({ type: 1, status: 1 });
TaskSchema.index({ lockExpiresAt: 1 }, { expireAfterSeconds: 0 });

const TaskModel: Model<TaskDocument> = model<TaskDocument>('Task', TaskSchema);

export class MongoTaskStore implements TaskStore {
  async create<TInput, TOutput>(
    type: TaskType,
    input: TInput,
    options: TaskOptions = {}
  ): Promise<Task<TInput, TOutput>> {
    const doc = await TaskModel.create({
      type,
      input,
      status: 'pending',
      maxRetries: options.maxRetries ?? 3,
      timeoutMs: options.timeoutMs ?? 30 * 60 * 1000,
      priority: options.priority ?? 0,
      metadata: options.metadata,
    });

    return this.toTask<TInput, TOutput>(doc);
  }

  async get<TInput, TOutput>(id: string): Promise<Task<TInput, TOutput> | null> {
    const doc = await TaskModel.findOne({ id }).exec();
    if (!doc) return null;
    return this.toTask<TInput, TOutput>(doc);
  }

  async update<TInput, TOutput>(
    id: string,
    updates: Partial<Task<TInput, TOutput>>
  ): Promise<Task<TInput, TOutput>> {
    const updateDoc: Partial<TaskDocument> = {};

    if (updates.status !== undefined) updateDoc.status = updates.status;
    if (updates.output !== undefined) updateDoc.output = updates.output;
    if (updates.error !== undefined) updateDoc.error = updates.error;
    if (updates.progress !== undefined) updateDoc.progress = updates.progress;
    if (updates.retryCount !== undefined) updateDoc.retryCount = updates.retryCount;
    if (updates.workerId !== undefined) updateDoc.workerId = updates.workerId;
    if (updates.startedAt !== undefined) updateDoc.startedAt = updates.startedAt;
    if (updates.completedAt !== undefined) updateDoc.completedAt = updates.completedAt;

    const doc = await TaskModel.findOneAndUpdate(
      { id },
      { $set: updateDoc },
      { new: true }
    ).exec();

    if (!doc) {
      throw new Error(`Task not found: ${id}`);
    }

    return this.toTask<TInput, TOutput>(doc);
  }

  async list(filter: TaskFilter = {}, limit = 100): Promise<Task[]> {
    const query: Record<string, unknown> = {};

    if (filter.type) {
      query.type = filter.type;
    }

    if (filter.status) {
      if (Array.isArray(filter.status)) {
        query.status = { $in: filter.status };
      } else {
        query.status = filter.status;
      }
    }

    if (filter.workerId) {
      query.workerId = filter.workerId;
    }

    if (filter.createdBefore || filter.createdAfter) {
      query.createdAt = {};
      if (filter.createdBefore) {
        (query.createdAt as Record<string, unknown>).$lt = filter.createdBefore;
      }
      if (filter.createdAfter) {
        (query.createdAt as Record<string, unknown>).$gt = filter.createdAfter;
      }
    }

    const docs = await TaskModel.find(query)
      .sort({ createdAt: -1 })
      .limit(limit)
      .exec();

    return docs.map((doc) => this.toTask(doc));
  }

  async delete(id: string): Promise<void> {
    await TaskModel.deleteOne({ id }).exec();
  }

  async acquireLock(id: string, workerId: string, ttlMs: number): Promise<boolean> {
    const lockToken = randomUUID();
    const lockExpiresAt = new Date(Date.now() + ttlMs);

    const result = await TaskModel.updateOne(
      {
        id,
        $or: [
          { lockToken: { $exists: false } },
          { lockExpiresAt: { $lt: new Date() } },
        ],
      },
      {
        $set: {
          lockToken,
          lockExpiresAt,
          workerId,
        },
      }
    ).exec();

    return result.modifiedCount === 1;
  }

  async releaseLock(id: string, workerId: string): Promise<void> {
    await TaskModel.updateOne(
      { id, workerId },
      {
        $unset: {
          lockToken: 1,
          lockExpiresAt: 1,
        },
      }
    ).exec();
  }

  private toTask<TInput, TOutput>(doc: TaskDocument): Task<TInput, TOutput> {
    return {
      id: doc.id,
      type: doc.type,
      status: doc.status,
      input: doc.input as TInput,
      output: doc.output as TOutput | undefined,
      error: doc.error,
      progress: doc.progress,
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
      startedAt: doc.startedAt,
      completedAt: doc.completedAt,
      retryCount: doc.retryCount,
      maxRetries: doc.maxRetries,
      timeoutMs: doc.timeoutMs,
      priority: doc.priority,
      metadata: doc.metadata,
      workerId: doc.workerId,
    };
  }
}

export const mongoTaskStore = new MongoTaskStore();
