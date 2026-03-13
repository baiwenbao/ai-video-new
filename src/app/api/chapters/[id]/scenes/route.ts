import { NextRequest, NextResponse } from 'next/server';
import { processScenes } from '@/lib/services/chapterProcessor';

/**
 * 场景处理 API（基于字段检测的无状态设计）
 * 
 * 设计原则：
 * - 通过检测 scenes[].assets.imagePath 判断是否需要生成图片
 * - 通过检测 scenes[].assets.videoPath 判断是否需要生成视频
 * - 幂等性：已生成的字段不会重复生成
 * - 自动执行：图片生成后自动继续生成视频、计算时间线、渲染
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: chapterId } = await params;
    const body = await request.json();
    const { projectId, generateImages, generateVideos } = body;

    if (!projectId) {
      return NextResponse.json(
        { success: false, error: '缺少 projectId' },
        { status: 400 }
      );
    }

    // 基于字段检测的场景处理
    const result = await processScenes(projectId, chapterId, {
      generateImages: generateImages !== false,
      generateVideos: generateVideos !== false,
    });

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
    console.error('Scenes processing error:', error);
    return NextResponse.json(
      { success: false, error: '场景处理失败' },
      { status: 500 }
    );
  }
}
