import type { Scene } from '@/types/domain/scene';
import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db/mongoose';
import { projectRepository } from '@/lib/db/repositories/ProjectRepository';
import { generateImage } from '@/lib/volcengine/image';
import { submitVideoGeneration } from '@/lib/volcengine/video';
import { saveImage } from '@/lib/services/storage';
import { getStylePromptConfig } from '@/lib/services/styleService';
import { getFirstChapterScenes, setFirstChapterScenes } from '@/lib/utils/projectCompat';
import { buildImageToImagePromptEnhanced } from '@/lib/volcengine/prompts/image';
import { imageUrlsToBase64 } from '@/lib/utils/imageHelpers';
import { z } from 'zod';

export const maxDuration = 300; // 5 分钟（等待视频生成完成）

// 视频时长限制（秒）
const MIN_VIDEO_DURATION = 2;
const MAX_VIDEO_DURATION = 12;

const regenerateSchema = z.object({
  projectId: z.string().min(1),
  type: z.enum(['image', 'video', 'both']).default('both'),
});

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await connectDB();
    const { id: sceneId } = await params;
    const body = await request.json();

    const parseResult = regenerateSchema.safeParse(body);
    if (!parseResult.success) {
      console.error('[regenerate] 参数验证失败:', parseResult.error);
      return NextResponse.json(
        { success: false, error: '参数验证失败' },
        { status: 400 }
      );
    }

    const { projectId, type } = parseResult.data;

    const project = await projectRepository.findById(projectId);
    if (!project) {
      console.error('[regenerate] 项目不存在:', projectId);
      return NextResponse.json(
        { success: false, error: '项目不存在' },
        { status: 404 }
      );
    }

    const scenes = getFirstChapterScenes(project);
    const sceneIndex = scenes.findIndex((s) => s.id === sceneId);
    if (sceneIndex === -1) {
      console.error('[regenerate] 分镜不存在:', sceneId);
      return NextResponse.json(
        { success: false, error: '分镜不存在' },
        { status: 404 }
      );
    }

    const scene = scenes[sceneIndex] as unknown as Scene;
    const styleConfig = getStylePromptConfig(project.settings?.artStyle?.styleId);

    // v8.0.0: 处理嵌套的 shots
    if (scene.shots && scene.shots.length > 0) {
      const { waitForVideoCompletion } = await import('@/lib/volcengine/video');
      const { saveVideo } = await import('@/lib/services/storage');
      const axios = (await import('axios')).default;

      for (let i = 0; i < scene.shots.length; i++) {
        const shot = scene.shots[i];

        if (type === 'image' || type === 'both') {
          const imagePrompt = shot.visual.prompt || '';
          if (!imagePrompt) continue;

          // 从场景和项目角色库构建角色资料
          const sceneCharacters = (scene.characters || []) as Array<{ name: string }>;
          const characterBaseImages: Record<string, string> = {};
          for (const char of sceneCharacters) {
            const charProfile = project.characterLibrary.find((c) => c.name === char.name);
            if (!charProfile) continue;
            const primaryImage = charProfile.visual?.referenceImages?.find((r) => r.isPrimary)?.url;
            if (primaryImage) {
              try {
                const base64 = await imageUrlsToBase64([primaryImage]);
                if (base64.length > 0) characterBaseImages[char.name] = base64[0];
              } catch (err) { console.error('[regenerate] 转换角色参考图失败:', char.name, err); }
            }
          }

          const characterProfiles = sceneCharacters
            .map((char) => {
              const charProfile = project.characterLibrary.find((c) => c.name === char.name);
              return charProfile ? {
                name: char.name,
                appearance: charProfile.visual?.traits?.appearance || '',
                clothing: '',
                expression: '',
              } : null;
            })
            .filter((c): c is { name: string; appearance: string; clothing: string; expression: string } => c !== null);

          const { prompt, referenceImages, referenceType } = buildImageToImagePromptEnhanced(
            imagePrompt,
            characterProfiles,
            characterBaseImages,
            undefined,
            undefined,
            undefined,
            styleConfig
          );

          const imgResult = await generateImage({
            prompt,
            negativePrompt: styleConfig.negative,
            referenceImages: referenceImages.length > 0 ? referenceImages : undefined,
            referenceType,
          });

          if (imgResult.success && imgResult.data?.imageData) {
            const imageBuffer = Buffer.from(imgResult.data.imageData, 'base64');
            const savedImg = await saveImage(projectId, `scene_${scene.order}_shot_${i}_image_${Date.now()}.png`, imageBuffer);
            if (savedImg.success) {
              // 统一设置 assets 结构：status 字段表示整体状态
              shot.assets = {
                ...shot.assets,
                imageUrl: savedImg.url,     // 主要使用：图片访问 URL
                imagePath: savedImg.path,   // 兼容字段：本地存储路径
                status: 'image_only',       // 统一状态
                videoStatus: undefined,     // 清除旧状态
                videoTaskId: undefined,
              } as typeof shot.assets;
            }
          }
        }

        if (type === 'video' || type === 'both') {
          const imageUrl = shot.assets?.imageUrl || shot.assets?.imagePath;
          if (!imageUrl) continue;

          // 镜头时长
          const duration = Math.min(MAX_VIDEO_DURATION, Math.max(MIN_VIDEO_DURATION, (shot.actualDuration || shot.estimatedDuration || 2000) / 1000));
          const videoPrompt = shot.visual.videoPrompt || shot.visual.prompt || '';

          const vidResult = await submitVideoGeneration({
            imageUrl,
            prompt: `${styleConfig.positive}，${videoPrompt}`,
            duration: Math.ceil(duration),
          });

          if (vidResult.success && vidResult.data) {
            const taskId = vidResult.data.taskId;

            const result = await waitForVideoCompletion(taskId, { maxAttempts: 120, interval: 5000 });
            if (result.success && result.data?.videoUrl) {
              try {
                const response = await axios.get(result.data.videoUrl, { responseType: 'arraybuffer', timeout: 60000 });
                const videoBuffer = Buffer.from(response.data);
                const filename = `scene_${scene.order}_shot_${i}_video_${Date.now()}.mp4`;
                const saveResult = await saveVideo(projectId, filename, videoBuffer);
                if (saveResult.success && saveResult.url) {
                  // 统一设置 assets 结构：status 字段表示整体状态
                  shot.assets = {
                    ...shot.assets,
                    videoUrl: saveResult.url,   // 主要使用：视频访问 URL
                    videoPath: saveResult.path, // 兼容字段：本地存储路径
                    videoStatus: 'completed',   // 兼容字段：视频任务状态
                    status: 'video_completed',  // 统一状态
                    videoTaskId: taskId,
                  } as typeof shot.assets;
                }
              } catch (err) { console.error('[regenerate] 视频下载失败:', err); }
            }
          }
        }
      }

      // 更新场景级别的代表性资源为第一个镜头的资源
      if (scene.shots[0].assets) {
        scene.assets = {
          ...scene.assets,
          imageUrl: scene.shots[0].assets.imageUrl,
          imagePath: scene.shots[0].assets.imagePath,
          videoUrl: scene.shots[0].assets.videoUrl,
          videoPath: scene.shots[0].assets.videoPath,
          videoStatus: scene.shots[0].assets.videoStatus,
          status: scene.shots[0].assets.status,  // 同步统一状态
        };
      }
    } else {
      return NextResponse.json(
        { success: false, error: '场景缺少镜头数据' },
        { status: 400 }
      );
    }

    setFirstChapterScenes(project, scenes);
    await project.save();

    return NextResponse.json({
      success: true,
      data: scenes[sceneIndex],
    });

  } catch (error: unknown) {
    console.error('[regenerate] error:', error);
    const message = error instanceof Error ? error.message : '重新生成失败';
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}
