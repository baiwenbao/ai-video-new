import { NextRequest, NextResponse } from 'next/server';
import { getProjectAndChapter, saveProject } from '@/lib/services/chapterProcessor/utils';

export async function PUT(req: NextRequest) {
  try {
    const { projectId, chapterId, sceneId, updatedScene } = await req.json();

    if (!projectId || !chapterId || !sceneId || !updatedScene) {
      return NextResponse.json({ error: 'Missing required fields: projectId, chapterId, sceneId, updatedScene' }, { status: 400 });
    }

    const result = await getProjectAndChapter(projectId, chapterId);
    if (!result) {
      return NextResponse.json({ error: 'Project or chapter not found' }, { status: 404 });
    }

    const { project, chapter } = result;
    const sceneIndex = chapter.scenes.findIndex(s => s.id === sceneId);

    if (sceneIndex === -1) {
      return NextResponse.json({ error: 'Scene not found' }, { status: 404 });
    }

    // 更新场景数据
    chapter.scenes[sceneIndex] = { ...chapter.scenes[sceneIndex], ...updatedScene };

    await saveProject(project);

    return NextResponse.json({
      success: true,
      message: '场景更新成功',
      data: { scene: chapter.scenes[sceneIndex] }
    });
  } catch (error) {
    console.error('Error updating scene:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}