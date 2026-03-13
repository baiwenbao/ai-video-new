
import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db/mongoose';
import { projectRepository } from '@/lib/db/repositories/ProjectRepository';
import { getFirstChapterScenes, setFirstChapterScenes } from '@/lib/utils/projectCompat';

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await connectDB();
    const { id: sceneId } = await params;
    const body = await request.json();
    const { projectId, ...updates } = body;

    if (!projectId) {
      return NextResponse.json(
        { success: false, error: 'projectId 是必需的' },
        { status: 400 }
      );
    }

    const project = await projectRepository.findById(projectId);
    if (!project) {
      return NextResponse.json(
        { success: false, error: '项目不存在' },
        { status: 404 }
      );
    }

    const scenes = getFirstChapterScenes(project);
    const sceneIndex = scenes.findIndex((s) => s.id === sceneId);
    if (sceneIndex === -1) {
      return NextResponse.json(
        { success: false, error: '分镜不存在' },
        { status: 404 }
      );
    }

    const currentSceneData = scenes[sceneIndex]; // IScene 类型

    const updatedScene = {
      ...currentSceneData,
      ...updates,
      // 将 narration 字符串转换为新的 narration 对象格式（向下兼容处理）
      narration: (() => {
        if (typeof updates.narration === 'object' && updates.narration !== null) {
          // 如果更新的 narration 是对象
          return updates.narration;
        } else if (typeof updates.narration === 'string') {
          // 如果更新的 narration 是字符串，保留现有的（如果是对象），并更新文本部分
          return {
            ...((typeof currentSceneData.narration === 'object' && currentSceneData.narration) || {}),
            text: updates.narration
          };
        } else {
          // 保留原有的 narration
          return currentSceneData.narration;
        }
      })(),

      audio: {
        ...currentSceneData.audio,
        ...(updates.audio || {}),
      },
    };

    scenes[sceneIndex] = updatedScene;
    setFirstChapterScenes(project, scenes);
    await project.save();

    return NextResponse.json({ success: true, data: updatedScene });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : '更新失败';
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await connectDB();
    const { id: sceneId } = await params;
    const { searchParams } = new URL(request.url);
    const projectId = searchParams.get('projectId');

    if (!projectId) {
      return NextResponse.json(
        { success: false, error: 'projectId 是必需的' },
        { status: 400 }
      );
    }

    const project = await projectRepository.findById(projectId);
    if (!project) {
      return NextResponse.json(
        { success: false, error: '项目不存在' },
        { status: 404 }
      );
    }

    let scenes = getFirstChapterScenes(project);
    scenes = scenes.filter((s) => s.id !== sceneId);
    const reorderedScenes = scenes.map((s, i) => ({
      ...s,
      order: i,
    })) as typeof scenes;

    setFirstChapterScenes(project, reorderedScenes);
    await project.save();

    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : '删除失败';
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}
