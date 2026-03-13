import { NextRequest, NextResponse } from 'next/server';
import { generateAudio } from '@/lib/services/chapterProcessor';

/**
 * POST /api/chapters/[id]/generate-audio
 * 生成章节音频（旁白 TTS + 角色 TTS）
 */
export const POST = async (
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) => {
  try {
    const chapterId = (await params).id;

    // 从请求体获取 projectId
    const body = await request.json();
    const { projectId } = body;

    if (!projectId) {
      return NextResponse.json(
        { success: false, error: 'Project ID is required' },
        { status: 400 }
      );
    }

    // 生成音频
    const result = await generateAudio(projectId, chapterId);

    if (!result.success) {
      return NextResponse.json(
        { success: false, error: result.error },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      data: result.data,
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    return NextResponse.json(
      { success: false, error: msg },
      { status: 500 }
    );
  }
};
