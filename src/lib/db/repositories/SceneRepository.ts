import { Project } from '../models/Project';
import type { IScene } from '../models/Scene';

class SceneRepository {
  async findScenesByChapter(projectId: string, chapterId: string): Promise<IScene[] | null> {
    const project = await Project.findOne(
      { _id: projectId, 'chapters.id': chapterId },
      { 'chapters.$': 1 }
    ).lean();
    
    const projectData = project as unknown as { chapters?: Array<{ scenes?: IScene[] }> };
    const chapter = projectData?.chapters?.[0];
    return chapter?.scenes || null;
  }

  async addScene(projectId: string, chapterId: string, scene: IScene) {
    return Project.findOneAndUpdate(
      { _id: projectId, 'chapters.id': chapterId },
      { $push: { 'chapters.$.scenes': scene } },
      { new: true }
    ).exec();
  }

  async updateScene(
    projectId: string,
    chapterId: string,
    sceneId: string,
    sceneData: Partial<IScene>
  ) {
    const updateObj: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(sceneData)) {
      updateObj[`chapters.$.scenes.$[scene].${key}`] = value;
    }
    
    return Project.findOneAndUpdate(
      { _id: projectId, 'chapters.id': chapterId },
      { $set: updateObj },
      {
        arrayFilters: [{ 'scene.id': sceneId }],
        new: true,
      }
    ).exec();
  }

  async deleteScene(projectId: string, chapterId: string, sceneId: string) {
    return Project.findOneAndUpdate(
      { _id: projectId, 'chapters.id': chapterId },
      { $pull: { 'chapters.$.scenes': { id: sceneId } } },
      { new: true }
    ).exec();
  }
}

export const sceneRepository = new SceneRepository();
