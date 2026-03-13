import { NextResponse } from 'next/server';
import { access, mkdir } from 'fs/promises';
import path from 'path';
import { connectDB } from '@/lib/db/mongoose';
import { getProjectAndChapter } from '@/lib/services/chapterProcessor/utils';

const STORAGE_BASE = process.env.STORAGE_PATH || './storage';

/**
 * 诊断存储和场景图片问题
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await connectDB();
    const { id: chapterId } = await params;
    const projectId = '69a11e220dffe39e6e43e220'; // 临时硬编码用于测试

    const result = await getProjectAndChapter(projectId, chapterId);
    if (!result) {
      return NextResponse.json({
        success: false,
        error: '项目或章节不存在',
      });
    }

    const { chapter } = result;
    const diagnostics = {
      storageBase: STORAGE_BASE,
      storagePath: path.resolve(STORAGE_BASE),
      chapterId,
      projectId,
      totalScenes: chapter.scenes.length,
      scenes: [] as Array<{
        sceneOrder: number;
        narration: string;
        imagePath?: string;
        imageUrl?: string;
        isExternalUrl: boolean;
        isLocalUrl: boolean;
      }>,
      storageDirs: {} as Record<string, boolean>,
    };

    // 检查每个场景的图片 URL
    for (const scene of chapter.scenes) {
      const imagePath = scene.assets?.imagePath;
      const imageUrl = scene.assets?.imageUrl;
      const narrationText = typeof scene.narration === 'string' 
        ? scene.narration 
        : scene.narration?.text || '';

      diagnostics.scenes.push({
        sceneOrder: scene.order,
        narration: narrationText.substring(0, 50) + '...',
        imagePath,
        imageUrl,
        isExternalUrl: !!(imagePath && imagePath.startsWith('http') && !imagePath.includes('/api/storage/')),
        isLocalUrl: !!(imagePath && imagePath.includes('/api/storage/')),
      });
    }

    // 检查存储目录
    const dirsToCheck = [
      STORAGE_BASE,
      path.join(STORAGE_BASE, 'images'),
      path.join(STORAGE_BASE, 'images', 'projects'),
      path.join(STORAGE_BASE, 'images', 'projects', projectId),
    ];

    for (const dir of dirsToCheck) {
      try {
        await access(dir);
        diagnostics.storageDirs[dir] = true;
      } catch {
        diagnostics.storageDirs[dir] = false;
      }
    }

    // 创建缺失的目录
    for (const dir of dirsToCheck) {
      if (!diagnostics.storageDirs[dir]) {
        try {
          await mkdir(dir, { recursive: true });
          diagnostics.storageDirs[dir] = true;
          diagnostics.storageDirs[dir + ' (created)'] = true;
        } catch (error) {
          console.error(`创建目录失败 ${dir}:`, error);
        }
      }
    }

    return NextResponse.json({
      success: true,
      data: diagnostics,
    });
  } catch (error) {
    console.error('诊断错误:', error);
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : '诊断失败',
    });
  }
}
