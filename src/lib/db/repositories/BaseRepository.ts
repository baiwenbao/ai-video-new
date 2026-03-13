import type { Model, Document, QueryOptions } from 'mongoose';
import { AppError, ErrorCode, ErrorCategory } from '@/lib/errors';

type FilterQuery<T> = Record<string, T>;
type UpdateQuery<T> = Record<string, T>;

export interface RepositoryOptions {
  deletedAtField?: string;
  softDelete?: boolean;
}

export abstract class BaseRepository<
  TDoc extends Document,
  TDomain,
  TCreateInput = unknown
> {
  protected readonly options: Required<RepositoryOptions>;

  constructor(
    protected model: Model<TDoc>,
    protected toDomain: (doc: TDoc) => TDomain,
    protected toDoc: (input: TCreateInput) => Partial<TDoc>,
    options: RepositoryOptions = {}
  ) {
    this.options = {
      deletedAtField: 'deletedAt',
      softDelete: false,
      ...options,
    };
  }

  async findAll(filter: FilterQuery<TDoc> = {}): Promise<TDomain[]> {
    const docs = await this.model.find(filter).exec();
    return docs.map((doc) => this.toDomain(doc as TDoc));
  }

  async findById(id: string): Promise<TDomain | null> {
    const doc = await this.model.findById(id).exec();
    return doc ? this.toDomain(doc as TDoc) : null;
  }

  async findByIdOrThrow(id: string): Promise<TDomain> {
    const result = await this.findById(id);
    if (!result) {
      throw AppError.notFound(this.getResourceName(), id);
    }
    return result;
  }

  async findOne(filter: FilterQuery<TDoc>): Promise<TDomain | null> {
    const doc = await this.model.findOne(filter).exec();
    return doc ? this.toDomain(doc as TDoc) : null;
  }

  async findOneOrThrow(filter: FilterQuery<TDoc>): Promise<TDomain> {
    const result = await this.findOne(filter);
    if (!result) {
      throw new AppError(ErrorCode.NOT_FOUND, `${this.getResourceName()} not found`, {
        category: ErrorCategory.BUSINESS,
        statusCode: 404,
      });
    }
    return result;
  }

  async create(input: TCreateInput): Promise<TDomain> {
    const docData = this.toDoc(input);
    const doc = await this.model.create(docData);
    return this.toDomain(doc as TDoc);
  }

  async update(
    id: string,
    input: Partial<TDomain> | Record<string, unknown>,
    options: QueryOptions & { new?: boolean } = { new: true }
  ): Promise<TDomain | null> {
    const doc = await this.model
      .findByIdAndUpdate(id, input as Record<string, unknown>, options)
      .exec();
    return doc ? this.toDomain(doc as TDoc) : null;
  }

  async updateOrThrow(
    id: string,
    input: Partial<TDomain> | Record<string, unknown>,
    options: QueryOptions & { new?: boolean } = { new: true }
  ): Promise<TDomain> {
    const result = await this.update(id, input, options);
    if (!result) {
      throw AppError.notFound(this.getResourceName(), id);
    }
    return result;
  }

  async delete(id: string): Promise<boolean> {
    if (this.options.softDelete) {
      const update = { [this.options.deletedAtField]: new Date() } as unknown as UpdateQuery<TDoc>;
      const result = await this.model
        .findByIdAndUpdate(id, update, { new: true })
        .exec();
      return !!result;
    } else {
      const result = await this.model.findByIdAndDelete(id).exec();
      return !!result;
    }
  }

  async deleteOrThrow(id: string): Promise<void> {
    const deleted = await this.delete(id);
    if (!deleted) {
      throw AppError.notFound(this.getResourceName(), id);
    }
  }

  async count(filter: FilterQuery<TDoc> = {}): Promise<number> {
    return this.model.countDocuments(filter).exec();
  }

  async exists(filter: FilterQuery<TDoc>): Promise<boolean> {
    const count = await this.model.countDocuments(filter).limit(1).exec();
    return count > 0;
  }

  async findPaginated(
    filter: FilterQuery<TDoc>,
    options: {
      page: number;
      pageSize: number;
      sort?: { field: string; order: 'asc' | 'desc' };
    }
  ): Promise<{
    items: TDomain[];
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
  }> {
    const { page, pageSize, sort } = options;
    const skip = (page - 1) * pageSize;

    let query = this.model.find(filter).skip(skip).limit(pageSize);

    if (sort) {
      query = query.sort({ [sort.field]: sort.order === 'asc' ? 1 : -1 });
    }

    const [docs, total] = await Promise.all([query.exec(), this.count(filter)]);

    return {
      items: docs.map((doc) => this.toDomain(doc as TDoc)),
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    };
  }

  protected abstract getResourceName(): string;
}
