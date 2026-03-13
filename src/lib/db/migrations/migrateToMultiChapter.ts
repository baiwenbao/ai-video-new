import { Project } from '../models/Project';
import mongoose from 'mongoose';

export async function migrateProjectToMultiChapter(projectId: string) {
  const project = await Project.findById(projectId).lean();
  if (!project) {
    throw new Error('Project not found');
  }

  const hasChapters = 'chapters' in project;
  const hasCharacterLibrary = 'characterLibrary' in project;

  if (hasChapters && hasCharacterLibrary) {
    return project;
  }

  const db = mongoose.connection.db;
  if (!db) {
    throw new Error('Database connection not available');
  }
  const collection = db.collection('projects');

  const result = await collection.updateOne(
    { _id: new mongoose.Types.ObjectId(projectId) },
    {
      $set: {
        chapters: [],
        chapterOrder: [],
        characterLibrary: [],
        settings: {
          artStyle: { name: '动漫风格', modifiers: [] },
          narrationVoice: { voiceType: 'BV001_streaming', name: '默认旁白' },
          defaultMotionType: 'static',
        },
        output: {
          outputStrategy: 'per_chapter',
        },
      },
      $unset: { characters: '', scenes: '' },
    }
  );

  if (result.modifiedCount === 0) {
    throw new Error('Migration failed - no documents modified');
  }

  const migrated = await Project.findById(projectId).lean();
  return migrated;
}

export async function migrateAllProjects() {
  const oldProjects = await Project.find({
    $or: [
      { characters: { $exists: true } },
      { chapters: { $exists: false } },
    ],
  });

  const results = [];
  for (const project of oldProjects) {
    try {
      const migrated = await migrateProjectToMultiChapter(project.id);
      results.push({ id: project.id, success: true, data: migrated });
    } catch (error) {
      results.push({
        id: project.id,
        success: false,
        error: error instanceof Error ? error.message : 'Migration failed',
      });
    }
  }

  return results;
}
