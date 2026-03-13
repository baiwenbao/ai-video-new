import { NextRequest, NextResponse } from 'next/server';
import { generateCharacters } from '@/lib/services/chapterProcessor';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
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

    // Generate characters (directly into characterLibrary)
    const result = await generateCharacters(projectId, chapterId);

    if (!result.success) {
      return NextResponse.json(
        { success: false, error: result.error },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      data: result.data,
    });
  } catch (error) {
    console.error('Characters processing error:', error);
    return NextResponse.json(
      { success: false, error: '角色处理失败' },
      { status: 500 }
    );
  }
}
