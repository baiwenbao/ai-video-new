import { NextRequest, NextResponse } from 'next/server';
import { getProjectAndChapter, saveProject } from '@/lib/services/chapterProcessor/utils';
import { saveImage } from '@/lib/services/storage';
import { connectDB } from '@/lib/db/mongoose';

/**
 * 迁移场景外部 URL 到本地存储
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await connectDB();
    const { id: chapterId } = await params;
    const body = await request.json();
    const { projectId } = body;

    if (!projectId) {
      return NextResponse.json(
        { success: false, error: '缺少 projectId' },
        { status: 400 }
      );
    }

    const result = await getProjectAndChapter(projectId, chapterId);
    if (!result) {
      return NextResponse.json(
        { success: false, error: '项目或章节不存在' },
        { status: 404 }
      );
    }

    const { project, chapter } = result;
    let migratedCount = 0;

    // 遍历所有场景，迁移外部 URL
    for (const scene of chapter.scenes) {
      // 检查 imagePath 是否是外部 URL
      if (scene.assets?.imagePath && scene.assets.imagePath.startsWith('http')) {
        // 检查是否是火山引擎的临时 URL（不是我们的 /api/storage/ 路径）
        if (!scene.assets.imagePath.includes('/api/storage/')) {
          try {
            // 从外部 URL 下载图片
            const response = await fetch(scene.assets.imagePath);
            if (response.ok) {
              const arrayBuffer = await response.arrayBuffer();
              const buffer = Buffer.from(arrayBuffer);

              // 保存到本地存储
              const filename = `scene_${chapter.order}_${scene.order}_migrated_${Date.now()}.png`;
              const saveResult = await saveImage(projectId, filename, buffer);

              if (saveResult.success && saveResult.url) {
                // 更新场景数据
                scene.assets.imagePath = saveResult.url;
                scene.assets.imageUrl = saveResult.url;
                migratedCount++;
                console.log(`迁移场景 ${scene.order} 图片成功：${saveResult.url}`);
              }
            }
          } catch (error) {
            console.error(`迁移场景 ${scene.order} 图片失败:`, error);
            // 继续处理下一个场景
          }
        }
      }
    }

    if (migratedCount > 0) {
      await saveProject(project);
    }

    return NextResponse.json({
      success: true,
      data: {
        migratedCount,
        totalScenes: chapter.scenes.length,
      },
    });
  } catch (error) {
    console.error('迁移场景图片错误:', error);
    return NextResponse.json(
      { success: false, error: '迁移失败' },
      { status: 500 }
    );
  }
}
