import type { IScene } from '@/lib/db/models/Scene';
import { NextRequest, NextResponse } from 'next/server';
import { projectRepository } from '@/lib/db/repositories/ProjectRepository';
import { createSceneSchema } from '@/lib/db/validators/scene';
import { connectDB } from '@/lib/db/mongoose';
import { getFirstChapterScenes, setFirstChapterScenes, ensureChapter } from '@/lib/utils/projectCompat';

export async function GET(request: NextRequest) {
  try {
    await connectDB();
    const { searchParams } = new URL(request.url);
    const projectId = searchParams.get('projectId');
    
    if (!projectId) {
      return NextResponse.json(
        { success: false, error: '项目ID不能为空' },
        { status: 400 }
      );
    }
    
    const project = await projectRepository.findById(projectId);
    const scenes = project ? getFirstChapterScenes(project) : [];
    return NextResponse.json({ success: true, data: scenes });
  } catch {
    return NextResponse.json(
      { success: false, error: '获取分镜失败' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    await connectDB();
    const body = await request.json();
    const { projectId, ...sceneData } = body;
    
    if (!projectId) {
      return NextResponse.json(
        { success: false, error: '项目ID不能为空' },
        { status: 400 }
      );
    }
    
    const validated = createSceneSchema.parse(sceneData);
    const project = await projectRepository.findById(projectId);
    
    if (!project) {
      return NextResponse.json(
        { success: false, error: '项目不存在' },
        { status: 404 }
      );
    }
    
    ensureChapter(project);
    const scenes = getFirstChapterScenes(project);
    
    const newScene = {
      id: `scene_${Date.now()}`,
      order: scenes.length,
      narration: validated.narration,
      visual: {
        prompt: validated.visual.prompt,
        motionType: validated.visual.motionType || 'static',
      },
      characters: validated.characters || [],
      soundEffects: [],
      audio: {
        narrationRange: [0, 0] as [number, number],
        characterPieces: [],
        bufferTime: 300,
      },
      timeline: {
        finalStart: 0,
        finalEnd: 0,
      },
      assets: {},
    };
    
    scenes.push(newScene as unknown as IScene);
    setFirstChapterScenes(project, scenes);
    await project.save();
    
    return NextResponse.json({ success: true, data: newScene }, { status: 201 });
  } catch {
    return NextResponse.json(
      { success: false, error: '创建分镜失败' },
      { status: 500 }
    );
  }
}
