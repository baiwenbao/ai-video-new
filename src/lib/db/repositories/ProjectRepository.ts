import { Project, IProject } from '../models/Project';
import { BaseRepository } from './BaseRepository';
import type { IChapter } from '../models/Chapter';

/**
 * @deprecated Use the new ProjectRepository from '@/lib/db/repositories/ProjectRepository.new'
 * This class maintains backward compatibility with the existing codebase.
 */
class ProjectRepository extends BaseRepository<IProject, IProject> {
  constructor() {
    super(
      Project,
      (doc) => doc,
      (input) => input as Partial<IProject>
    );
  }

  async findWithChapters(id: string): Promise<IProject | null> {
    return this.model.findById(id).exec();
  }

  async findByChapterId(chapterId: string): Promise<IProject | null> {
    return this.model.findOne({ 'chapters.id': chapterId }).exec();
  }
  async findByTaskId(taskId: string): Promise<IProject | null> {
    return this.model.findOne({ 'output.videoTask.taskId': taskId }).exec();
  }

  async updateChapter(
    projectId: string,
    chapterId: string,
    chapterData: Partial<IChapter>
  ) {
    const updateObj: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(chapterData)) {
      updateObj[`chapters.$.${key}`] = value;
    }
    
    return this.model
      .findOneAndUpdate(
        { _id: projectId, 'chapters.id': chapterId },
        { $set: updateObj },
        { new: true }
      )
      .exec();
  }

  async updateChapterTimeline(projectId: string, chapters: IProject['chapters']) {
    return this.model
      .findByIdAndUpdate(projectId, { $set: { chapters } }, { new: true })
      .exec();
  }

  async updateStatus(
    projectId: string,
    status: IProject['status']
  ) {
    return this.model.findByIdAndUpdate(projectId, { status }, { new: true }).exec();
  }

  async updateCharacterLibrary(
    projectId: string,
    characterLibrary: IProject['characterLibrary']
  ) {
    return this.model
      .findByIdAndUpdate(projectId, { characterLibrary }, { new: true })
      .exec();
  }

  async updateOutput(
    projectId: string,
    output: Partial<IProject['output']>
  ) {
    return this.model
      .findByIdAndUpdate(projectId, { $set: { output } }, { new: true })
      .exec();
  }

  protected getResourceName(): string {
    return 'Project';
  }
}

export const projectRepository = new ProjectRepository();
