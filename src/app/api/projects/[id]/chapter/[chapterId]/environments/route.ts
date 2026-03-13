import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db/mongoose';
import { generateEnvironments as generateEnvironmentsInternal } from '@/lib/services/chapterProcessor';

/**
 * POST /api/projects/[id]/chapter/[chapterId]/environments
 *
 * 为指定章节生成环境参考图片
 */
export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string; chapterId: string }> }
) {
  try {
    await connectDB();

    const { id: projectId, chapterId } = await params;

    if (!projectId || !chapterId) {
      return NextResponse.json(
        { success: false, error: '缺少必要参数' },
        { status: 400 }
      );
    }

    const result = await generateEnvironmentsInternal(projectId, chapterId);

    if (!result.success) {
      return NextResponse.json(
        { success: false, error: result.error },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      data: {
        generatedEnvironments: result.data!.generatedEnvironments,
      },
    });

  } catch (error) {
    console.error('生成环境参考图失败:', error);
    return NextResponse.json(
      { success: false, error: '生成环境参考图失败' },
      { status: 500 }
    );
  }
}
