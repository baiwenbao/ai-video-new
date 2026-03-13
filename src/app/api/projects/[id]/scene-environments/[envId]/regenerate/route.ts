import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db/mongoose';
import { projectRepository } from '@/lib/db/repositories/ProjectRepository';
import { generateEnvironmentReferenceImage } from '@/lib/services/environmentGenerator';
import type { IProject } from '@/lib/db/models/Project';

/**
 * POST /api/projects/[id]/scene-environments/[envId]/regenerate
 * 
 * 重新生成指定场景环境的参考图片
 */
export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string; envId: string }> }
) {
  try {
    await connectDB();

    const { id: projectId, envId } = await params;

    if (!projectId || !envId) {
      return NextResponse.json(
        { success: false, error: '缺少必要参数' },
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

    const envLibrary = (project as IProject).sceneEnvironmentLibrary || [];
    const env = envLibrary.find(e => e.id === envId);

    if (!env) {
      return NextResponse.json(
        { success: false, error: '场景环境不存在' },
        { status: 404 }
      );
    }

    const styleId = (project as IProject).settings?.artStyle?.styleId;

    // 重新生成环境参考图
    const result = await generateEnvironmentReferenceImage(
      { name: env.name, description: env.description || env.name },
      projectId,
      styleId
    );

    // 更新环境库中的图片 URL
    const envIndex = envLibrary.findIndex(e => e.id === envId);
    if (envIndex !== -1) {
      envLibrary[envIndex].generatedImageUrl = result.imagePath;
      envLibrary[envIndex].referenceImageUrl = result.imagePath;
      envLibrary[envIndex].createdPrompt = result.createdPrompt;
      envLibrary[envIndex].isSystemGenerated = true;

      await projectRepository.update(projectId, {
        $set: {
          [`sceneEnvironmentLibrary.${envIndex}`]: envLibrary[envIndex]
        }
      });
    }

    return NextResponse.json({
      success: true,
      data: {
        imageUrl: result.imagePath,
        prompt: result.createdPrompt,
      },
    });

  } catch (error) {
    console.error('重新生成环境参考图失败:', error);
    return NextResponse.json(
      { success: false, error: '重新生成环境参考图失败' },
      { status: 500 }
    );
  }
}
