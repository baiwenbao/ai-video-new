import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db/mongoose';
import { projectRepository } from '@/lib/db/repositories/ProjectRepository';

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await connectDB();
    const { id: chapterId } = await params;

    const projects = await projectRepository.findAll();

    for (const project of projects) {
      const chapter = project.chapters.find(ch => ch.id === chapterId);
      if (chapter) {
        const processedScenes = chapter.scenes.filter(
          s => s.assets?.videoUrl
        ).length;

        // v7.1.0: 通过字段检测计算状态
        let computedStatus: string;
        if (chapter.error) {
          computedStatus = 'error';
        } else if (chapter.assets?.videoPath) {
          computedStatus = 'completed';
        } else if (chapter.audio?.narrationPath) {
          computedStatus = 'audio_confirmed';
        } else if (chapter.scenes && chapter.scenes.length > 0) {
          computedStatus = 'characters_confirmed';
        } else {
          computedStatus = 'pending';
        }

        return NextResponse.json({
          success: true,
          data: {
            chapterId,
            projectId: project._id.toString(),
            title: chapter.title,
            order: chapter.order,
            status: computedStatus,
            totalScenes: chapter.scenes.length,
            processedScenes,
            progress: chapter.scenes.length > 0
              ? Math.round((processedScenes / chapter.scenes.length) * 100)
              : 0,
            error: chapter.error,
            audio: chapter.audio,
            updatedAt: chapter.updatedAt,
          },
        });
      }
    }

    return NextResponse.json(
      { success: false, error: '章节不存在' },
      { status: 404 }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : '获取状态失败';
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}
