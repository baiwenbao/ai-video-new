import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { Project } from '@/lib/db/models/Project';

function fixUrl(url: string | undefined): string | undefined {
  if (!url) return undefined;
  
  let fixed = url;
  
  // 1. 修复错误的 /api/storage/ -> /storage/
  if (fixed.includes('/api/storage/')) {
    fixed = fixed.replace('/api/storage/', '/storage/');
  }
  
  // 2. 修复重复的 /api/api/
  if (fixed.includes('/api/api/')) {
    fixed = fixed.replace('/api/api/', '/api/');
  }
  
  // 3. 修复 http://localhost:3000/storage/ -> /storage/
  if (fixed.includes('http://localhost:3000/storage/')) {
    fixed = fixed.replace('http://localhost:3000/storage/', '/storage/');
  }
  
  // 4. 修复 /storage/... (已经正确)
  if (fixed.startsWith('/storage/')) {
    return fixed;
  }
  
  // 5. 修复 storage/... (缺少 /)
  if (fixed.startsWith('storage/')) {
    return '/' + fixed;
  }
  
  return fixed;
}

/**
 * 修复项目中所有 URL 格式问题
 */
export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await mongoose.connect(process.env.MONGODB_URI || '');
    const { id: projectId } = await params;

    const project = await Project.findById(projectId).lean(false);
    if (!project) {
      return NextResponse.json(
        { success: false, error: '项目不存在' },
        { status: 404 }
      );
    }

    let totalFixed = 0;

    // 修复所有章节的场景 URLs
    for (const chapter of project.chapters) {
      for (const scene of chapter.scenes) {
        let modified = false;

        if (scene.assets) {
          const originalImagePath = scene.assets.imagePath;
          const originalImageUrl = scene.assets.imageUrl;
          const originalVideoPath = scene.assets.videoPath;
          const originalVideoUrl = scene.assets.videoUrl;

          scene.assets.imagePath = fixUrl(scene.assets.imagePath);
          scene.assets.imageUrl = fixUrl(scene.assets.imageUrl);
          scene.assets.videoPath = fixUrl(scene.assets.videoPath);
          scene.assets.videoUrl = fixUrl(scene.assets.videoUrl);

          if (scene.assets.imagePath !== originalImagePath ||
              scene.assets.imageUrl !== originalImageUrl ||
              scene.assets.videoPath !== originalVideoPath ||
              scene.assets.videoUrl !== originalVideoUrl) {
            modified = true;
            console.log(`修复章节 ${chapter.order} 场景 ${scene.order}:`, scene.assets);
          }
        }

        if (modified) totalFixed++;
      }
    }

    // 修复角色参考图 URLs
    let characterFixedCount = 0;
    for (const character of project.characterLibrary) {
      let charModified = false;
      
      if (character.visual?.referenceImages) {
        for (const refImage of character.visual.referenceImages) {
          if (refImage.url) {
            const originalUrl = refImage.url;
            const fixedUrl = fixUrl(refImage.url);
            if (fixedUrl) {
              refImage.url = fixedUrl;
              if (refImage.url !== originalUrl) {
                charModified = true;
              }
            }
          }
        }
      }
      
      if (charModified) characterFixedCount++;
    }

    // 修复环境参考图 URLs
    let environmentFixedCount = 0;
    if (project.sceneEnvironmentLibrary) {
      for (const env of project.sceneEnvironmentLibrary) {
        let envModified = false;

        if (env.referenceImageUrl) {
          const originalUrl = env.referenceImageUrl;
          const fixedUrl = fixUrl(env.referenceImageUrl);
          if (fixedUrl) {
            env.referenceImageUrl = fixedUrl;
            if (env.referenceImageUrl !== originalUrl) {
              envModified = true;
            }
          }
        }
        
        if (env.generatedImageUrl) {
          const originalUrl = env.generatedImageUrl;
          const fixedUrl = fixUrl(env.generatedImageUrl);
          if (fixedUrl) {
            env.generatedImageUrl = fixedUrl;
            if (env.generatedImageUrl !== originalUrl) {
              envModified = true;
            }
          }
        }
        
        if (envModified) environmentFixedCount++;
      }
    }

    totalFixed += characterFixedCount + environmentFixedCount;
    
    if (totalFixed > 0) {
      await project.save();
    }

    return NextResponse.json({
      success: true,
      data: {
        totalFixed,
        characterFixedCount,
        environmentFixedCount,
        totalChapters: project.chapters.length,
      },
    });
  } catch (error) {
    console.error('修复 URL 错误:', error);
    return NextResponse.json(
      { success: false, error: '修复失败：' + (error as Error).message },
      { status: 500 }
    );
  }
}
