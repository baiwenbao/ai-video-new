import { NextRequest, NextResponse } from 'next/server';
import { generateSceneImagePrompt } from '@/lib/services/scenePromptGenerator';
import { projectRepository } from '@/lib/db/repositories/ProjectRepository';
import { connectDB } from '@/lib/db/mongoose';
import type { SceneEnvironmentCreateInput } from '@/types/domain/sceneEnvironment';
import type { IProject } from '@/lib/db/models/Project';

export interface AddSceneEnvironmentRequest {
  name: string;
  description?: string;
  referenceImageUrl: string;
  referenceImageData?: string;
  createdPrompt?: string;
  isPrimary?: boolean;
  // 🔥 新增字段
  generatedImageUrl?: string;
  isSystemGenerated?: boolean;
}

export interface UpdateSceneEnvironmentRequest extends Partial<AddSceneEnvironmentRequest> {
  id: string;
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await connectDB();

    const { id: projectId } = await params;
    const project = await projectRepository.findById(projectId);

    if (!project) {
      return NextResponse.json(
        { success: false, error: '项目不存在' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: (project as IProject).sceneEnvironmentLibrary || []
    });
  } catch (error) {
    console.error('获取场景环境失败:', error);
    return NextResponse.json(
      { success: false, error: '获取场景环境失败' },
      { status: 500 }
    );
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await connectDB();

    const { id: projectId } = await params;
    const project = await projectRepository.findById(projectId);

    if (!project) {
      return NextResponse.json(
        { success: false, error: '项目不存在' },
        { status: 404 }
      );
    }

    const body: AddSceneEnvironmentRequest = await request.json();
    const { name, description, referenceImageUrl } = body;

    // 如果没有提供参考图但有描述，则自动生成图片提示词
    let createdPrompt = body.createdPrompt;
    if (!referenceImageUrl && description?.trim()) {
      const result = await generateSceneImagePrompt(name, description);
      if (result.success && result.prompt) {
        createdPrompt = result.prompt;
      }
    }

    const newEnv: SceneEnvironmentCreateInput & { id: string } = {
      id: `env_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`,
      name,
      description,
      referenceImageUrl: referenceImageUrl || '',
      createdPrompt,
      // 🔥 新增字段
      generatedImageUrl: body.generatedImageUrl,
      isSystemGenerated: body.isSystemGenerated ?? false,
      isPrimary: body.isPrimary ?? false,
    };

    const updated = await projectRepository.update(projectId, {
      $push: {
        sceneEnvironmentLibrary: newEnv
      }
    });

    return NextResponse.json({
      success: true,
      data: (updated as IProject).sceneEnvironmentLibrary
    });
  } catch (error) {
    console.error('添加场景环境失败:', error);
    return NextResponse.json(
      { success: false, error: '添加场景环境失败' },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await connectDB();

    const { id: projectId } = await params;
    const project = await projectRepository.findById(projectId);

    if (!project) {
      return NextResponse.json(
        { success: false, error: '项目不存在' },
        { status: 404 }
      );
    }

    const body: UpdateSceneEnvironmentRequest = await request.json();
    const { id: envId, ...updates } = body;

    const envIndex = (project as IProject).sceneEnvironmentLibrary?.findIndex((e) => e.id === envId);
    if (envIndex === undefined || envIndex === -1) {
      return NextResponse.json(
        { success: false, error: '场景环境不存在' },
        { status: 404 }
      );
    }

    if (!(project as IProject).sceneEnvironmentLibrary) return;

    Object.assign((project as IProject).sceneEnvironmentLibrary[envIndex], updates);

    await projectRepository.update(projectId, {
      $set: {
        [`sceneEnvironmentLibrary.${envIndex}`]: (project as IProject).sceneEnvironmentLibrary[envIndex]
      }
    });

    return NextResponse.json({
      success: true,
      data: (project as IProject).sceneEnvironmentLibrary
    });
  } catch (error) {
    console.error('更新场景环境失败:', error);
    return NextResponse.json(
      { success: false, error: '更新场景环境失败' },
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

    const { id: projectId } = await params;
    const project = await projectRepository.findById(projectId);

    if (!project) {
      return NextResponse.json(
        { success: false, error: '项目不存在' },
        { status: 404 }
      );
    }

    const { searchParams } = new URL(request.url);
    const envId = searchParams.get('id');

    if (!envId) {
      return NextResponse.json(
        { success: false, error: '场景环境 ID 必填' },
        { status: 400 }
      );
    }

    const updated = await projectRepository.update(projectId, {
      $pull: {
        sceneEnvironmentLibrary: { id: envId }
      }
    });

    return NextResponse.json({
      success: true,
      data: (updated as IProject).sceneEnvironmentLibrary
    });
  } catch (error) {
    console.error('删除场景环境失败:', error);
    return NextResponse.json(
      { success: false, error: '删除场景环境失败' },
      { status: 500 }
    );
  }
}
