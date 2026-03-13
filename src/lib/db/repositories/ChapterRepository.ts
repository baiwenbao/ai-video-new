import { Project, IProject } from '../models/Project';
import type { IChapter } from '../models/Chapter';
import { AppError, ErrorCode, ErrorCategory } from '@/lib/errors';

/**
 * ChapterRepository handles chapter operations within the project collection.
 * Note: Chapters are stored as nested documents in projects, not as a separate collection.
 */
export class ChapterRepository {
  private model = Project;

  async findChaptersByProjectId(projectId: string): Promise<IChapter[] | null> {
    const project = await this.model.findById(projectId).lean();
    return project?.chapters || null;
  }

  async findChapterById(projectId: string, chapterId: string): Promise<IChapter | null> {
    const project = await this.model.findOne(
      { _id: projectId, 'chapters.id': chapterId },
      { 'chapters.$': 1 }
    ).lean();
    return project?.chapters?.[0] || null;
  }

  async findChapterByIdOrThrow(projectId: string, chapterId: string): Promise<IChapter> {
    const chapter = await this.findChapterById(projectId, chapterId);
    if (!chapter) {
      throw new AppError(
        ErrorCode.NOT_FOUND,
        `Chapter ${chapterId} not found in project ${projectId}`,
        {
          statusCode: 404,
          category: ErrorCategory.BUSINESS,
        }
      );
    }
    return chapter;
  }

  async addChapter(projectId: string, chapter: IChapter): Promise<IProject | null> {
    return this.model.findByIdAndUpdate(
      projectId,
      { $push: { chapters: chapter } },
      { new: true }
    ).exec();
  }

  async updateChapter(
    projectId: string,
    chapterId: string,
    chapterData: Partial<IChapter>
  ): Promise<IProject | null> {
    const updateObj: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(chapterData)) {
      updateObj[`chapters.$.${key}`] = value;
    }

    return this.model.findOneAndUpdate(
      { _id: projectId, 'chapters.id': chapterId },
      { $set: updateObj },
      { new: true }
    ).exec();
  }

  async deleteChapter(projectId: string, chapterId: string): Promise<IProject | null> {
    return this.model.findByIdAndUpdate(
      projectId,
      { $pull: { chapters: { id: chapterId } } },
      { new: true }
    ).exec();
  }

  async reorderChapters(projectId: string, chapterOrder: string[]): Promise<IProject | null> {
    return this.model.findByIdAndUpdate(
      projectId,
      { chapterOrder },
      { new: true }
    ).exec();
  }

  async addChaptersBatch(projectId: string, chapters: IChapter[]): Promise<IProject | null> {
    return this.model.findByIdAndUpdate(
      projectId,
      { $push: { chapters: { $each: chapters } } },
      { new: true }
    ).exec();
  }
}

export const chapterRepository = new ChapterRepository();

