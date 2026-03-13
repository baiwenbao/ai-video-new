> **版本**: 1.1.0  
> **最后更新**: 2026-03-02

> **版本**: 1.0.0
> **最后更新**: 2026-03-02
> **技术栈**: MongoDB 6.x + Mongoose 9.2.1

---

## 📋 目录

- [1. 环境配置](#1-环境配置)
- [2. Schema 定义规范](#2-schema-定义规范)
- [3. Repository 模式](#3-repository-模式)
- [4. 数据验证](#4-数据验证)
- [5. 查询最佳实践](#5-查询最佳实践)
- [6. 索引优化](#6-索引优化)
- [7. 数据迁移](#7-数据迁移)
- [8. 常见错误](#8-常见错误)

---

## 1. 环境配置

### 1.1 数据库连接

```typescript
// src/lib/db/mongoose.ts
import mongoose from 'mongoose';

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/pasai';

if (!MONGODB_URI) {
  throw new Error('Please define the MONGODB_URI environment variable');
}

/**
 * 全局变量存储连接状态（开发环境热重用）
 */
let cached = global.mongoose;

if (!cached) {
  cached = global.mongoose = { conn: null, promise: null };
}

/**
 * 连接 MongoDB
 */
export async function connectDB() {
  if (cached.conn) {
    return cached.conn;
  }

  if (!cached.promise) {
    const opts = {
      bufferCommands: false,
    };

    cached.promise = mongoose.connect(MONGODB_URI, opts).then((mongoose) => {
      return mongoose;
    });
  }

  try {
    cached.conn = await cached.promise;
    console.log('MongoDB connected successfully');
  } catch (e) {
    cached.promise = null;
    throw e;
  }

  return cached.conn;
}

/**
 * 断开连接（仅在测试环境使用）
 */
export async function disconnectDB() {
  if (cached.conn) {
    await mongoose.disconnect();
    cached.conn = null;
    cached.promise = null;
  }
}
```

### 1.2 环境变量

```bash
# .env.local
MONGODB_URI=mongodb://localhost:27017/pasai
```

---

## 2. Schema 定义规范

### 2.1 基本结构

```typescript
// src/lib/db/models/Project.ts
import mongoose, { Schema, Document, Model } from 'mongoose';
import { z } from 'zod';

/**
 * TypeScript 接口（用于类型安全）
 */
export interface IProject extends Document {
  name: string;
  description?: string;
  status: ProjectStatus;
  chapters: mongoose.Types.ObjectId[];
  characterLibrary: ICharacterProfile[];
  settings: ProjectSettings;
  output: ProjectOutput;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * 嵌套类型定义
 */
export type ProjectStatus = 'draft' | 'processing' | 'completed' | 'error';

export interface ICharacterProfile {
  name: string;
  voice: IVoiceConfig;
  visual: ICharacterVisual;
  metadata: {
    firstAppearance: number;
    appearanceCount: number;
    type: 'protagonist' | 'major' | 'minor' | 'narrator';
  };
}

export interface IVoiceConfig {
  voiceType: string;
  name: string;
  speed?: number;
  pitch?: number;
}

/**
 * Mongoose Schema 定义
 */
const ProjectSchema = new Schema<IProject>(
  {
    name: {
      type: String,
      required: [true, '项目名称不能为空'],
      trim: true,
      maxlength: [100, '项目名称最多100字符'],
    },
    status: {
      type: String,
      enum: ['draft', 'processing', 'completed', 'error'],
      default: 'draft',
      required: true,
    },
    description: {
      type: String,
      trim: true,
      maxlength: [500, '描述最多500字符'],
    },
    chapters: [{
      type: Schema.Types.ObjectId,
      ref: 'Chapter',
    }],
    characterLibrary: [{
      name: {
        type: String,
        required: true,
      },
      voice: {
        voiceType: { type: String, required: true },
        name: { type: String, required: true },
        speed: { type: Number, min: 0.5, max: 2.0 },
        pitch: { type: Number, min: 0.5, max: 2.0 },
      },
      visual: {
        basePrompt: { type: String },
        traits: {
          appearance: { type: String },
          ageApparent: { type: String },
          distinctiveFeatures: [{ type: String }],
          temperament: { type: String },
        },
        referenceImages: [{
          id: String,
          url: String,
          source: { type: String, enum: ['generated', 'uploaded'] },
          isPrimary: { type: Boolean, default: false },
          description: String,
          seed: Number,
          createdAt: { type: Date, default: Date.now },
        }],
        outfits: [{
          name: String,
          description: String,
          referenceImage: String,
        }],
      },
      metadata: {
        firstAppearance: { type: Number, required: true },
        appearanceCount: { type: Number, default: 0 },
        type: {
          type: String,
          enum: ['protagonist', 'major', 'minor', 'narrator'],
          required: true,
        },
      },
    }],
    settings: {
      artStyle: {
        name: String,
        modifiers: [String],
      },
      narrationVoice: {
        voiceType: String,
        name: String,
      },
      defaultMotionType: {
        type: String,
        enum: ['static', 'zoom_in', 'zoom_out', 'pan_left', 'pan_right', 'dynamic'],
        default: 'static',
      },
    },
    output: {
      outputStrategy: {
        type: String,
        enum: ['per_chapter'],
        default: 'per_chapter',
      },
      finalVideoUrls: [String],
    },
  },
  {
    timestamps: true,  // 自动添加 createdAt 和 updatedAt
  }
);

/**
 * 索引定义
 */
ProjectSchema.index({ createdAt: -1 });  // 按创建时间降序
ProjectSchema.index({ status: 1, createdAt: -1 });  // 复合索引
ProjectSchema.index({ 'characterLibrary.name': 1 });  // 角色名索引

/**
 * 虚拟字段
 */
ProjectSchema.virtual('isProcessing').get(function(this: IProject) {
  return this.status === 'processing';
});

/**
 * 实例方法
 */
ProjectSchema.method('isCompleted', function(this: IProject): boolean {
  return this.status === 'completed';
});

/**
 * 静态方法
 */
ProjectSchema.static('findByStatus', function(status: ProjectStatus) {
  return this.find({ status });
});

/**
 * 导出 Model
 */
export const Project: Model<IProject> =
  mongoose.models.Project || mongoose.model<IProject>('Project', ProjectSchema);
```

### 2.2 Schema 类型映射

| JavaScript 类型 | Mongoose 类型 | TypeScript 类型 | 示例 |
|-----------------|--------------|-----------------|------|
| String | String | string | `name: String` |
| Number | Number | number | `age: Number` |
| Boolean | Boolean | boolean | `isActive: Boolean` |
| Date | Date | Date | `createdAt: Date` |
| Buffer | Buffer | Buffer | `file: Buffer` |
| ObjectId | Schema.Types.ObjectId | mongoose.Types.ObjectId | `userId: Schema.Types.ObjectId` |
| Array | `[Type]` | Type[] | `tags: [String]` |
| Mixed | Schema.Types.Mixed | any | `metadata: Schema.Types.Mixed` |
| Object | `Object` | Record<string, unknown> | `config: Object` |

---

## 3. Repository 模式

### 3.1 BaseRepository 抽象类

```typescript
// src/lib/db/repositories/BaseRepository.ts
import mongoose, { Model, Document, FilterQuery, UpdateQuery } from 'mongoose';
import { AppError } from '@/lib/errors';

export abstract class BaseRepository<T extends Document> {
  protected model: Model<T>;

  constructor(model: Model<T>) {
    this.model = model;
  }

  /**
   * 查找所有文档
   */
  async findAll(filter: FilterQuery<T> = {}): Promise<T[]> {
    return this.model.find(filter).lean<T[]>();
  }

  /**
   * 根据 ID 查找文档
   */
  async findById(id: string): Promise<T | null> {
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return null;
    }
    return this.model.findById(id).lean<T>();
  }

  /**
   * 创建文档
   */
  async create(data: Partial<T>): Promise<T> {
    const document = new this.model(data);
    return document.save();
  }

  /**
   * 更新文档
   */
  async update(
    id: string,
    updates: UpdateQuery<T>
  ): Promise<T | null> {
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new AppError('Invalid ID', 400);
    }
    return this.model.findByIdAndUpdate(id, updates, { new: true }).lean<T>();
  }

  /**
   * 删除文档
   */
  async delete(id: string): Promise<boolean> {
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new AppError('Invalid ID', 400);
    }
    const result = await this.model.findByIdAndDelete(id);
    return result !== null;
  }

  /**
   * 分页查询
   */
  async paginate(
    filter: FilterQuery<T> = {},
    options: {
      page?: number;
      limit?: number;
      sort?: Record<string, 1 | -1>;
    } = {}
  ): Promise<{ docs: T[]; total: number; page: number; pages: number }> {
    const { page = 1, limit = 10, sort = { createdAt: -1 } } = options;

    const skip = (page - 1) * limit;
    const [docs, total] = await Promise.all([
      this.model.find(filter).sort(sort).skip(skip).limit(limit).lean<T[]>(),
      this.model.countDocuments(filter),
    ]);

    const pages = Math.ceil(total / limit);

    return { docs, total, page, pages };
  }
}
```

### 3.2 ProjectRepository 实现类

```typescript
// src/lib/db/repositories/ProjectRepository.ts
import { BaseRepository } from './BaseRepository';
import { Project, IProject } from '../models/Project';

export class ProjectRepository extends BaseRepository<IProject> {
  constructor() {
    super(Project);
  }

  /**
   * 根据状态查找项目
   */
  async findByStatus(status: string): Promise<IProject[]> {
    return this.model.find({ status }).lean<IProject[]>();
  }

  /**
   * 查找包含指定角色的项目
   */
  async findByCharacter(characterName: string): Promise<IProject[]> {
    return this.model
      .find({
        'characterLibrary.name': characterName,
      })
      .lean<IProject[]>();
  }

  /**
   * 获取项目统计信息
   */
  async getStatistics(): Promise<{
    total: number;
    byStatus: Record<string, number>;
  }> {
    const [total, statusCounts] = await Promise.all([
      this.model.countDocuments(),
      this.model.aggregate([
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 },
          },
        },
      ]),
    ]);

    const byStatus = statusCounts.reduce((acc, { _id, count }) => {
      acc[_id] = count;
      return acc;
    }, {} as Record<string, number>);

    return { total, byStatus };
  }

  /**
   * 更新项目状态
   */
  async updateStatus(id: string, status: string): Promise<IProject | null> {
    return this.update(id, { status, updatedAt: new Date() });
  }

  /**
   * 删除项目及其所有相关数据（级联删除）
   */
  async deleteWithRelated(id: string): Promise<boolean> {
    const project = await this.findById(id);
    if (!project) {
      return false;
    }

    // 删除相关的章节
    const Chapter = mongoose.model('Chapter');
    await Chapter.deleteMany({ _id: { $in: project.chapters } });

    // 删除项目
    return this.delete(id);
  }
}

// 导出单例
export const projectRepository = new ProjectRepository();
```

---

## 4. 数据验证

### 4.1 Schema 验证

```typescript
// 使用 Mongoose 内置验证器
const UserSchema = new Schema({
  name: {
    type: String,
    required: [true, 'Name is required'],  // 必填
    trim: true,                           // 去除首尾空格
    minlength: [2, 'Name must be at least 2 characters'],
    maxlength: [50, 'Name cannot exceed 50 characters'],
  },
  email: {
    type: String,
    required: true,
    lowercase: true,  // 自动转小写
    trim: true,
    match: [/^\S+@\S+\.\S+$/, 'Please enter a valid email'],
  },
  age: {
    type: Number,
    min: [0, 'Age cannot be negative'],
    max: [120, 'Age cannot exceed 120'],
  },
  status: {
    type: String,
    enum: ['active', 'inactive', 'pending'],  // 枚举验证
    default: 'pending',
  },
});
```

### 4.2 自定义验证器

```typescript
// 自定义验证函数
ProjectSchema.path('name').validate(async function(value: string) {
  const project = await Project.findOne({ name: value, _id: { $ne: this._id } });
  return !project;
}, '项目名称已存在');

// 自定义验证器（使用 validator）
import validator from 'validator';

const UserSchema = new Schema({
  email: {
    type: String,
    validate: {
      validator: (value: string) => validator.isEmail(value),
      message: 'Invalid email format',
    },
  },
});
```

### 4.3 Zod 集成

```typescript
// src/lib/validators/project.ts
import { z } from 'zod';
import mongoose from 'mongoose';

export const createProjectSchema = z.object({
  name: z.string().min(1, '项目名称不能为空').max(100, '项目名称最多100字符'),
  description: z.string().max(500, '描述最多500字符').optional(),
  styleId: z.string().min(1, '必须选择画面风格'),
});

export const updateProjectSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().max(500).optional(),
  status: z.enum(['draft', 'processing', 'completed', 'error']).optional(),
});

// 在 API 路由中使用
import { createProjectSchema } from '@/lib/validators/project';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const validatedData = createProjectSchema.parse(body);

    const project = await projectRepository.create(validatedData);
    // ...
  } catch (error) {
    if (error instanceof z.ZodError) {
      // 处理验证错误
    }
  }
}
```

---

## 5. 查询最佳实践

### 5.1 基础查询

```typescript
// 查找单个
const project = await Project.findById(id);

// 条件查询
const activeProjects = await Project.find({ status: 'active' });

// 多条件查询
const projects = await Project.find({
  status: 'processing',
  createdAt: { $gte: new Date('2026-03-01') },
});

// 字段选择（投影）
const projectSummary = await Project.findById(id).select('name status createdAt');
```

### 5.2 复杂查询

```typescript
// 聚合查询
const stats = await Project.aggregate([
  {
    $match: { status: 'completed' },
  },
  {
    $group: {
      _id: '$settings.narrationVoice.name',
      count: { $sum: 1 },
      avgDuration: { $avg: '$totalDuration' },
    },
  },
  {
    $sort: { count: -1 },
  },
]);

// 嵌套查询
const projects = await Project.find({
  'characterLibrary.name': '顾玄',
  'characterLibrary.metadata.type': 'protagonist',
});

// 正则表达式查询
const projects = await Project.find({
  name: { $regex: /逆天/i },  // i 表示不区分大小写
});

// 数组查询
const projects = await Project.find({
  tags: { $in: ['玄幻', '修仙'] },  // 包含任意一个
  tags: { $all: ['玄幻', '修仙'] },  // 包含所有
});
```

### 5.3 关联查询（Populate）

```typescript
// 填充引用字段
const project = await Project.findById(id)
  .populate('chapters')  // 填充所有章节
  .lean();

// 填充嵌套字段
const project = await Project.findById(id)
  .populate({
    path: 'chapters',
    populate: {
      path: 'scenes',  // 填充章节中的场景
    },
  })
  .lean();

// 选择字段
const project = await Project.findById(id)
  .populate('chapters', 'title status createdAt')  // 只返回指定字段
  .lean();

// 自定义填充逻辑
const project = await Project.findById(id)
  .populate({
    path: 'chapters',
    match: { status: { $ne: 'deleted' } },
    options: { sort: { order: 1 } },
  })
  .lean();
```

---

## 6. 索引优化

### 6.1 定义索引

```typescript
// 单字段索引
ProjectSchema.index({ createdAt: -1 });

// 复合索引
ProjectSchema.index({ status: 1, createdAt: -1 });

// 嵌套字段索引
ProjectSchema.index({ 'characterLibrary.name': 1 });

// 文本索引（全文搜索）
ProjectSchema.index({ name: 'text', description: 'text' });

// 特殊索引（唯一索引）
ProjectSchema.index({ name: 1 }, { unique: true });

// 稀疏索引（允许 null 值不索引）
ProjectSchema.index({ externalId: 1 }, { sparse: true });
```

### 6.2 索引使用建议

```typescript
// ✅ 好的查询（使用索引）
const projects = await Project.find({ status: 'active' })
  .sort({ createdAt: -1 });
// 使用索引：{ status: 1, createdAt: -1 }

// ❌ 坏的查询（不使用索引）
const projects = await Project.find({
  $or: [
    { name: /test/i },
    { description: /test/i },
  ],
});
// 正则表达式前缀通配符无法使用索引

// ✅ 使用复合索引的查询
const projects = await Project.find({
  status: 'active',
  createdAt: { $gte: new Date('2026-01-01') },
}).sort({ createdAt: -1 });
// 索引顺序：{ status: 1, createdAt: -1 }
```

---

## 7. 数据迁移

### 7.1 迁移脚本

```typescript
// src/lib/db/migrations/migrateToMultiChapter.ts
import { Project, Chapter } from '../models';
import { projectRepository, chapterRepository } from '../repositories';

export async function migrateToMultiChapter() {
  console.log('开始迁移项目到多章节架构...');

  try {
    const projects = await projectRepository.findAll();

    for (const project of projects) {
      console.log(`处理项目: ${project.name}`);

      // 检查是否需要迁移
      if (project.chapters && project.chapters.length > 0) {
        console.log('  项目已包含章节数据，跳过');
        continue;
      }

      // 旧项目可能直接包含 scenes，需要重构
      if ((project as any).scenes && (project as any).scenes.length > 0) {
        console.log('  检测到旧结构，开始迁移...');

        // 创建新章节
        const chapter = await Chapter.create({
          projectId: project._id,
          order: 1,
          title: '第1章',
          novelContent: (project as any).originalContent,
          scenes: (project as any).scenes,
          status: 'completed',
        });

        // 更新项目
        await projectRepository.update(project._id.toString(), {
          chapters: [chapter._id],
          chapterOrder: [chapter._id.toString()],
        });

        console.log('  迁移完成');
      }
    }

    console.log('所有项目迁移完成');
  } catch (error) {
    console.error('迁移失败:', error);
    throw error;
  }
}
```

### 7.2 种子数据

```typescript
// src/lib/db/seed/styles.ts
import { Style } from '../models/Style';

const defaultStyles = [
  {
    name: '日系动漫',
    category: 'anime',
    description: '标准的日系动漫风格',
    modifiers: ['漫画风格', '赛璐珞上色', '明亮色彩'],
    isDefault: true,
  },
  {
    name: '韩漫厚涂',
    category: 'manhwa',
    description: '韩漫厚涂风格',
    modifiers: ['厚涂', '细腻光影', '真实质感'],
    isDefault: false,
  },
  {
    name: '国漫玄幻',
    category: 'xianxia',
    description: '国漫玄幻风格',
    modifiers: ['中国风', '玄幻氛围', '华丽特效'],
    isDefault: false,
  },
];

export async function seedStyles() {
  console.log('开始填充风格数据...');

  const count = await Style.countDocuments();
  if (count > 0) {
    console.log('风格数据已存在，跳过');
    return;
  }

  try {
    await Style.insertMany(defaultStyles);
    console.log(`成功插入 ${defaultStyles.length} 个风格`);
  } catch (error) {
    console.error('填充风格数据失败:', error);
    throw error;
  }
}
```

---

## 8. 常见错误

### 8.1 ObjectId 验证

```typescript
// ❌ 错误：直接使用字符串查询
const project = await Project.findById('invalid-id');  // 可能抛出异常

// ✅ 正确：验证 ObjectId
if (!mongoose.Types.ObjectId.isValid(id)) {
  throw new AppError('Invalid project ID', 400);
}
const project = await Project.findById(id);
```

### 8.2 修改 lean() 返回的数据

```typescript
// ❌ 错误：尝试修改 lean() 返回的对象
const project = await Project.findById(id).lean();
project.name = 'New Name';  // 错误！lean 返回的是普通对象

// ✅ 正确：使用 update
await Project.findByIdAndUpdate(id, { name: 'New Name' });

// 或者不使用 lean()
const project = await Project.findById(id);
if (project) {
  project.name = 'New Name';
  await project.save();
}
```

### 8.3 异步删除中间件

```typescript
// ❌ 错误：在中间件中使用异步删除不等待
ProjectSchema.pre('deleteOne', async function() {
  const Chapter = mongoose.model('Chapter');
  Chapter.deleteMany({ projectId: this._id });  // 不等待完成！
});

// ✅ 正确：使用 async/await
ProjectSchema.pre('deleteOne', async function() {
  const Chapter = mongoose.model('Chapter');
  await Chapter.deleteMany({ projectId: this._id });
});
```

### 8.4 事务处理

```typescript
// ⚠️ 注意：MongoDB 4.0+ 支持事务，需要副本集或分片集群
async function transferData(sourceId: string, targetId: string) {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    // 操作 1
    await Project.findByIdAndUpdate(
      sourceId,
      { $inc: { count: -1 } },
      { session }
    );

    // 操作 2
    await Project.findByIdAndUpdate(
      targetId,
      { $inc: { count: 1 } },
      { session }
    );

    // 提交事务
    await session.commitTransaction();
  } catch (error) {
    // 回滚事务
    await session.abortTransaction();
    throw error;
  } finally {
    session.endSession();
  }
}
```

---

## 📝 更新记录

| 版本 | 日期 | 修改内容 | 作者 |
|------|------|---------|------|
| 1.0.0 | 2026-03-02 | 初始版本 | PasAI Team |

---

**提示**: 开发时请参考 `docs/AGENTS.md` 获取 MongoDB Repository 的最佳实践。
