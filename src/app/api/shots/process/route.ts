import { NextRequest, NextResponse } from 'next/server';
import { getProjectAndChapter, saveProject } from '@/lib/services/chapterProcessor/utils';
import { generateImage } from '@/lib/volcengine/image';
import { buildImageToImagePrompt } from '@/lib/volcengine/prompts/image';
import { submitVideoGeneration, waitForVideoCompletion } from '@/lib/volcengine/video';
import { getStylePromptConfig } from '@/lib/services/styleService';
import { saveImage, downloadAndSaveVideo } from '@/lib/services/storage';
import { checkImageQuality, type ImageQualityReport } from '@/lib/utils/imageQualityChecker';
import { StyleLockManager } from '@/lib/utils/styleLock';
import type { SceneEnvironment } from '@/types/domain/sceneEnvironment';

export async function POST(req: NextRequest) {
  try {
    const { projectId, chapterId, sceneId, shotIndex, type, referExistingImage } = await req.json();

    if (!projectId || !chapterId || !sceneId || shotIndex === undefined || !type) {
      return NextResponse.json({ error: 'Missing required fields: projectId, chapterId, sceneId, shotIndex, type' }, { status: 400 });
    }

    if (type !== 'image' && type !== 'video') {
      return NextResponse.json({ error: 'Invalid type. Must be "image" or "video"' }, { status: 400 });
    }

    const result = await getProjectAndChapter(projectId, chapterId);
    if (!result) {
      return NextResponse.json({ error: 'Project or chapter not found' }, { status: 404 });
    }

    const { project, chapter } = result;
    const scene = chapter.scenes.find(s => s.id === sceneId);

    if (!scene) {
      return NextResponse.json({ error: 'Scene not found' }, { status: 404 });
    }

    if (!scene.shots || shotIndex < 0 || shotIndex >= scene.shots.length) {
      return NextResponse.json({ error: 'Invalid shot index' }, { status: 400 });
    }

    const shot = scene.shots[shotIndex];

    if (type === 'image') {
      // 生成 shot 的图片
      // v8.1.0: 优先使用 shot 级记录的角色，否则使用场景级
      const focalCharacterNames = (shot.characterNames && shot.characterNames.length > 0)
        ? shot.characterNames
        : (scene.characters || []).map((c) => c.name);

      const characterBaseImages: Record<string, string> = {};

      // 提取角色参考图
      for (const charName of focalCharacterNames) {
        const charProfile = project.characterLibrary.find(
          (c) => c.name === charName
        );
        const primaryImage = charProfile?.visual.referenceImages.find(
          (r) => r.isPrimary
        )?.url;

        if (primaryImage) {
          characterBaseImages[charName] = primaryImage;
        }
      }

      // 查找场景环境（文生图→图生图混合模式）
      let sceneEnvironmentRef: string | undefined;
      let environmentName: string | undefined = shot.environmentName;
      let environmentDescription: string | undefined;
      const sceneEnvId = scene.sceneEnvironmentId;

      // 如果显式说明要使用现有图片作为参考（图生图模式）
      if (referExistingImage && (shot.assets?.imageUrl || shot.assets?.imagePath)) {
        sceneEnvironmentRef = shot.assets?.imageUrl || shot.assets?.imagePath;
        console.log(`[processShot] 使用镜头现有图片作为参考图 (图生图模式): ${sceneEnvironmentRef}`);
      } else if (sceneEnvId) {
        const env = project.sceneEnvironmentLibrary?.find(
          (e: SceneEnvironment) => e.id === sceneEnvId
        );

        if (env) {
          // 优先使用系统生成的参考图，其次是用户上传的
          sceneEnvironmentRef =
            env.generatedImageUrl ||
            env.referenceImageUrl ||
            env.referenceImageData;

          environmentName = environmentName || env.name;
          environmentDescription = env.description || env.createdPrompt || '';
        }
      }

      // 严格校验原则 - 图片提示词质量检查
      if (!shot.visual?.prompt) {
        return NextResponse.json({ error: `镜头 ${shotIndex} 缺少图片提示词，无法生成图片` }, { status: 400 });
      }

      if (shot.visual.prompt.length < 30) {
        console.warn(`[processShot] 镜头 ${shotIndex} 图片提示词过短 (${shot.visual.prompt.length}字)，可能影响生成质量`);
      }

      const styleConfig = getStylePromptConfig(project.settings?.artStyle?.styleId);
      const artStyle = project.settings?.artStyle?.styleId || '韩漫厚涂风';

      // 初始化风格锁定管理器
      const styleLockManager = new StyleLockManager(artStyle);

      // 应用风格锁定（首帧之后）
      let imagePrompt = shot.visual.prompt;
      if (styleLockManager.isLocked()) {
        imagePrompt = styleLockManager.applyToScene(imagePrompt);
      }

      const { prompt, referenceImages, referenceType } = buildImageToImagePrompt(
        imagePrompt,
        focalCharacterNames,
        characterBaseImages,
        sceneEnvironmentRef,
        environmentName,
        environmentDescription,
        styleConfig
      );

      const imageResult = await generateImage({
        prompt,
        negativePrompt: styleConfig.negative,
        referenceImages,
        referenceType,
        width: 1024,
        height: 576,
      });

      if (imageResult.success && imageResult.data) {
        // 使用 imageData（base64）保存到本地存储
        let imageUrl: string | undefined;
        let imagePath: string | undefined;
        let imageBuffer: Buffer | undefined;

        if (imageResult.data.imageData) {
          imageBuffer = Buffer.from(imageResult.data.imageData, 'base64');
          const filename = `shot_${chapter.order}_${scene.order}_${shotIndex}_${Date.now()}.png`;
          const saveResult = await saveImage(
            projectId,
            filename,
            imageBuffer
          );

          if (saveResult.success && saveResult.url) {
            imageUrl = saveResult.url;
            imagePath = saveResult.path;
          }
        }

        // 如果本地保存失败，回退到使用 API 返回的 URL
        if (!imageUrl && imageResult.data.url) {
          imageUrl = imageResult.data.url;
        }

        // 图片质量检查
        let qualityReport: ImageQualityReport | null = null;
        if (imageBuffer) {
          qualityReport = await checkImageQuality(imageBuffer);

          if (!qualityReport.pass) {
            console.warn(`[processShot] 镜头 ${shotIndex} 图片质量不达标:`, {
              score: qualityReport.score,
              issues: qualityReport.issues,
            });

            // 标记质量问题
            shot.assets = shot.assets || {};
            shot.assets.qualityIssues = qualityReport.issues;
          }
        }

        // 为 shot 设置图片路径（统一结构）
        shot.assets = {
          ...shot.assets,
          imageUrl: imageUrl,     // 主要使用：图片访问 URL
          imagePath: imagePath,   // 兼容字段：本地存储路径
          status: 'image_only',   // 统一状态
        } as typeof shot.assets;

        // 风格锁定：首帧作为后续参考
        if (!styleLockManager.isLocked() && imageBuffer) {
          await styleLockManager.setFirstFrame(imageBuffer);
          console.log('[processShot] 已设置首帧风格锁定');
        }

        // 文生图→图生图混合：首次生成为环境参考图
        if (sceneEnvId && !sceneEnvironmentRef && project.sceneEnvironmentLibrary) {
          const envLib = project.sceneEnvironmentLibrary;
          const envIndex = envLib.findIndex(
            (e) => e.id === sceneEnvId
          );

          if (envIndex !== -1) {
            envLib[envIndex].generatedImageUrl = imageUrl;
            envLib[envIndex].isSystemGenerated = true;
          }
        }

        await saveProject(project);

        return NextResponse.json({
          success: true,
          message: `镜头 ${shotIndex} 图片生成成功`,
          data: {
            shotIndex,
            imageUrl
          }
        });
      } else {
        return NextResponse.json({
          success: false,
          error: `镜头 ${shotIndex} 图片生成失败: ${imageResult.error || 'Unknown error'}`
        }, { status: 500 });
      }
    } else if (type === 'video') {
      // 生成 shot 的视频
      if (!shot.assets?.imagePath) {
        return NextResponse.json({ error: `镜头 ${shotIndex} 需要先生成图片才能生成视频` }, { status: 400 });
      }

      if (!shot.visual?.videoPrompt) {
        return NextResponse.json({ error: `镜头 ${shotIndex} 缺少视频提示词，无法生成视频` }, { status: 400 });
      }

      const videoResult = await submitVideoGeneration({
        imageUrl: shot.assets.imagePath,
        prompt: shot.visual.videoPrompt,
        duration: Math.ceil((shot.actualDuration || shot.estimatedDuration || 2000) / 1000), // 优先使用实际时长，转为秒
      });

      if (videoResult.success && videoResult.data) {
        const waitResult = await waitForVideoCompletion(
          videoResult.data.taskId
        );
        if (waitResult.success && waitResult.data?.videoUrl) {
          // 下载视频并保存到本地存储
          const filename = `shot_${chapter.order}_${scene.order}_${shotIndex}_${Date.now()}.mp4`;
          const downloadResult = await downloadAndSaveVideo(projectId, waitResult.data.videoUrl, filename);

          // 统一设置 assets 结构（使用类型断言）
          shot.assets = {
            ...shot.assets,
            videoUrl: downloadResult.url || waitResult.data.videoUrl, // 优先使用本地 URL，回退到远程
            videoPath: downloadResult.path || waitResult.data.videoUrl, // 优先使用本地路径，回退到远程
            videoStatus: 'completed',    // 兼容字段：视频任务状态
            status: 'video_completed',   // 统一状态
          } as typeof shot.assets;

          await saveProject(project);

          return NextResponse.json({
            success: true,
            message: `镜头 ${shotIndex} 视频生成成功`,
            data: {
              shotIndex,
              videoUrl: downloadResult.url || waitResult.data.videoUrl
            }
          });
        } else {
          return NextResponse.json({
            success: false,
            error: `等待视频生成完成失败: ${waitResult.error || 'Unknown error'}`
          }, { status: 500 });
        }
      } else {
        return NextResponse.json({
          success: false,
          error: `提交视频生成任务失败: ${videoResult.error || 'Unknown error'}`
        }, { status: 500 });
      }
    }
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
  } catch (error) {
    console.error('Error processing shot:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}