
import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db/mongoose';
import { Project } from '@/lib/db/models/Project';

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    const { id: chapterId } = await params;
    const body = await request.json();
    const { projectId } = body;

    if (!projectId) {
      return NextResponse.json(
        { success: false, error: '缺少 projectId' },
        { status: 400 }
      );
    }

    await connectDB();

    const project = await Project.findById(projectId);
    if (!project) {
      return NextResponse.json(
        { success: false, error: '项目不存在' },
        { status: 404 }
      );
    }

    const chapter = project.chapters.find((c) => c.id === chapterId);
    if (!chapter) {
      return NextResponse.json(
        { success: false, error: '章节不存在' },
        { status: 404 }
      );
    }

    // v7.1.0: 通过字段检测判断是否在处理中或错误
    const hasError = !!chapter.error;
    const hasVideo = !!chapter.assets?.videoPath;
    
    // 只能重置错误或未完成的章节
    if (!hasError && hasVideo) {
      return NextResponse.json(
        { success: false, error: '只能重置错误或未完成的章节' },
        { status: 400 }
      );
    }

    // v7.1.0: 重置章节字段
    chapter.error = undefined;
    chapter.scenes = [];
    chapter.audio = {};
    chapter.assets = {};
    chapter.updatedAt = new Date();

    await project.save();

    return NextResponse.json({
      success: true,
      data: {
        chapterId,
        status: 'pending',
      },
    });
  } catch (error) {
    console.error('重置章节状态失败:', error);
    return NextResponse.json(
      { success: false, error: '重置失败' },
      { status: 500 }
    );
  }
}
