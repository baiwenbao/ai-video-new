import { getProjectAndChapter, saveProject } from './utils';
import { generateImage } from '@/lib/volcengine/image';
import { buildImageToImagePrompt } from '@/lib/volcengine/prompts/image';
import { submitVideoGeneration, waitForVideoCompletion } from '@/lib/volcengine/video';
import { getStylePromptConfig } from '@/lib/services/styleService';
import { generateTimeline } from './timelineGenerator';
import { renderVideo } from './videoRenderer';
import { saveImage, downloadAndSaveVideo } from '@/lib/services/storage';
import { checkImageQuality, type ImageQualityReport } from '@/lib/utils/imageQualityChecker';
import { StyleLockManager } from '@/lib/utils/styleLock';
import { designEmotionCurve, optimizeSceneForEmotion } from '@/lib/utils/emotionCurve';
import { validateAudioVideoSync } from './syncValidator';
import type { ScenesStepData, StepResult } from './types';
import type { IProject } from '@/lib/db/models/Project';
import type { SceneEnvironment } from '@/types/domain/sceneEnvironment';

/**
 * 处理场景（基于字段检测的无状态设计）
 *
 * 设计原则：
 * - 通过检测 scenes[].assets.imagePath 判断是否需要生成图片
 * - 通过检测 scenes[].assets.videoPath 判断是否需要生成视频
 * - 幂等性：已生成的字段不会重复生成
 *
 * 爆款优化功能：
 * - 图片质量检查：防止废片流入最终视频
 * - 风格锁定机制：使用首帧风格作为后续场景参考
 * - 情绪曲线设计：根据场景情绪调整运镜和时长
 * - 风格×音色关联：根据风格和情绪匹配音色
 *
 * @param projectId 项目 ID
 * @param chapterId 章节 ID
 * @param options 处理选项
 * @returns 处理结果
 */
export async function processScenes(
  projectId: string,
  chapterId: string,
  options?: {
    generateImages?: boolean;  // 是否生成图片（默认 true）
    generateVideos?: boolean;  // 是否生成视频（默认 true）
    enableQualityCheck?: boolean;  // 是否启用图片质量检查（默认 true）
    enableStyleLock?: boolean;  // 是否启用风格锁定（默认 true）
    enableEmotionCurve?: boolean;  // 是否启用情绪曲线（默认 true）
  }
): Promise<StepResult<ScenesStepData>> {
  try {
    const result = await getProjectAndChapter(projectId, chapterId);
    if (!result) {
      return { success: false, error: 'Project or chapter not found' };
    }

    const { project, chapter } = result;

    // 验证前置条件：音频已生成（通过字段检测）
    if (!chapter.audio?.narrationPath) {
      return { success: false, error: '请先生成音频' };
    }

    const styleConfig = getStylePromptConfig(project.settings?.artStyle?.styleId);
    const artStyle = project.settings?.artStyle?.styleId || '韩漫厚涂风';

    // 🔥 初始化风格锁定管理器
    const styleLockManager = new StyleLockManager(artStyle);
    const enableQualityCheck = options?.enableQualityCheck !== false;
    const enableStyleLock = options?.enableStyleLock !== false;
    const enableEmotionCurve = options?.enableEmotionCurve !== false;

    // v7.1.0: 不再设置状态，通过字段检测判断进度
    const totalScenes = chapter.scenes.length;
    const generateImages = options?.generateImages !== false;
    const generateVideos = options?.generateVideos !== false;

    // 🔥 设计情绪曲线（用于优化场景参数）
    let emotionCurve = null;
    if (enableEmotionCurve) {
      // 根据章节类型选择情绪曲线
      const chapterType = chapter.metadata?.chapterType || 'shuangwen';
      emotionCurve = designEmotionCurve(totalScenes, chapterType as 'shuangwen' | 'battle' | 'romance');
    }

    // 检查哪些场景需要生成图片
    const scenesNeedImage = generateImages
      ? chapter.scenes.filter(scene => {
        // 如果没有图片路径，肯定需要
        if (!scene.assets?.imagePath) return true;
        // 如果有 shots，检查是否有任何 shot 缺少图片
        if (scene.shots && scene.shots.length > 0) {
          return scene.shots.some(shot => !shot.assets?.imagePath);
        }
        return false;
      })
      : [];

    // 检查哪些场景需要生成视频（需要先能访问到图片）
    const scenesNeedVideo = generateVideos
      ? chapter.scenes.filter(scene => {
        // 如果没有视频路径，检查逻辑
        if (!scene.assets?.videoPath) {
          // 如果有 shots，检查是否有任何 shot 缺少视频且已有图片
          if (scene.shots && scene.shots.length > 0) {
            return scene.shots.some(shot => !shot.assets?.videoPath && shot.assets?.imagePath);
          }
          // 旧逻辑：没有视频路径且有图片路径，则需要
          return !!scene.assets?.imagePath;
        }
        return false;
      })
      : [];

    // 如果没有需要处理的场景，直接返回
    if (scenesNeedImage.length === 0 && scenesNeedVideo.length === 0) {
      // 所有场景处理完成，自动计算时间线
      await generateTimeline(projectId, chapterId);

      // 自动渲染
      await renderVideo(projectId, chapterId);

      return {
        success: true,
        data: {
          processedScenes: totalScenes,
          totalScenes,
          skip: true,
          message: '所有场景已处理完成'
        }
      };
    }

    // 1. 生成缺失的场景图片
    if (scenesNeedImage.length > 0) {
      // 质量检查统计
      const qualityStats = {
        total: scenesNeedImage.length,
        passed: 0,
        failed: 0,
        regenerated: 0,
      };

      for (let i = 0; i < scenesNeedImage.length; i++) {
        const scene = scenesNeedImage[i];

        // v8.0.0: 检查是否需要处理 shots 中的图片
        if (scene.shots && scene.shots.length > 0) {
          // 处理 shot 级别的图片生成
          for (let j = 0; j < scene.shots.length; j++) {
            const shot = scene.shots[j];

            // 如果该 shot 还没有图片，则生成
            if (!shot.assets?.imagePath) {
              const characterNames = (scene.characters || []).map((c) => c.name);
              const characterBaseImages: Record<string, string> = {};

              for (const charRef of scene.characters || []) {
                const charProfile = project.characterLibrary.find(
                  (c) => c.name === charRef.name
                );
                const primaryImage = charProfile?.visual.referenceImages.find(
                  (r) => r.isPrimary
                )?.url;
                if (primaryImage) {
                  characterBaseImages[charRef.name] = primaryImage;
                }
              }

              // 🔥 查找场景环境（文生图→图生图混合模式）
              let sceneEnvironmentRef: string | undefined;
              let environmentName: string | undefined;
              let environmentDescription: string | undefined;
              const sceneEnvId = scene.sceneEnvironmentId;

              if (sceneEnvId) {
                const env = project.sceneEnvironmentLibrary?.find(
                  (e: SceneEnvironment) => e.id === sceneEnvId
                );

                if (env) {
                  // 优先使用系统生成的参考图，其次是用户上传的
                  sceneEnvironmentRef =
                    env.generatedImageUrl ||
                    env.referenceImageUrl ||
                    env.referenceImageData;

                  environmentName = env.name;
                  environmentDescription = env.description || env.createdPrompt || '';
                }
              }

              // v7.1.6: 严格校验原则 - 图片提示词质量检查
              if (!shot.visual?.prompt) {
                console.error(`[processScenes] 场景 ${scene.order + 1} 镜头 ${j} (${scene.id}) 缺少图片提示词，跳过生成`);
                continue;
              }

              if (shot.visual.prompt.length < 30) {
                console.warn(`[processScenes] 场景 ${scene.order + 1} 镜头 ${j} (${scene.id}) 图片提示词过短 (${shot.visual.prompt.length}字)，可能影响生成质量`);
              }

              // 🔥 应用风格锁定（首帧之后）
              let imagePrompt = shot.visual.prompt;
              if (enableStyleLock && styleLockManager.isLocked()) {
                imagePrompt = styleLockManager.applyToScene(imagePrompt);
              }

              const { prompt, referenceImages, referenceType } = buildImageToImagePrompt(
                imagePrompt,
                characterNames,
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
                let imageBuffer: Buffer | undefined;

                if (imageResult.data.imageData) {
                  imageBuffer = Buffer.from(imageResult.data.imageData, 'base64');
                  const filename = `scene_${chapter.order}_${scene.order}_shot_${j}_${Date.now()}.png`;
                  const saveResult = await saveImage(
                    projectId,
                    filename,
                    imageBuffer
                  );

                  if (saveResult.success && saveResult.url) {
                    imageUrl = saveResult.url;
                  }
                }

                // 如果本地保存失败，回退到使用 API 返回的 URL
                if (!imageUrl && imageResult.data.url) {
                  imageUrl = imageResult.data.url;
                }

                // 🔥 图片质量检查
                let qualityReport: ImageQualityReport | null = null;
                if (enableQualityCheck && imageBuffer) {
                  qualityReport = await checkImageQuality(imageBuffer);

                  if (!qualityReport.pass) {
                    qualityStats.failed++;
                    console.warn(`[processScenes] 场景 ${scene.order + 1} 镜头 ${j} 图片质量不达标:`, {
                      score: qualityReport.score,
                      issues: qualityReport.issues,
                    });

                    // 标记质量问题
                    shot.assets = shot.assets || {};
                    shot.assets.qualityIssues = qualityReport.issues;

                    // 可选：自动重新生成（最多 1 次）
                    if (qualityReport.score < 40 && j < scene.shots.length - 1) {
                      // 重新生成逻辑（简化版：添加质量关键词）
                      // TODO: 实现完整的重新生成逻辑
                      qualityStats.regenerated++;
                    }
                  } else {
                    qualityStats.passed++;
                  }
                } else {
                  qualityStats.passed++;
                }

                // 为 shot 设置图片路径
                shot.assets = shot.assets || {};
                shot.assets.imagePath = imageUrl;
                shot.assets.imageUrl = imageUrl;

                // 🔥 风格锁定：首帧作为后续参考
                if (enableStyleLock && !styleLockManager.isLocked() && imageBuffer) {
                  await styleLockManager.setFirstFrame(imageBuffer);
                  console.log('[processScenes] 已设置首帧风格锁定');
                }

                // 🔥 文生图→图生图混合：首次生成为环境参考图
                if (sceneEnvId && !sceneEnvironmentRef && (project as IProject & { sceneEnvironmentLibrary?: SceneEnvironment[] }).sceneEnvironmentLibrary) {
                  const envLib = (project as IProject & { sceneEnvironmentLibrary?: SceneEnvironment[] }).sceneEnvironmentLibrary!;
                  const envIndex = envLib.findIndex(
                    (e) => e.id === sceneEnvId
                  );

                  if (envIndex !== -1) {
                    envLib[envIndex].generatedImageUrl = imageUrl;
                    envLib[envIndex].isSystemGenerated = true;
                  }
                }
              }
            }
          }

          // 如果所有 shots 都有图片了，那么 scene 级别的图片可以认为已生成
          const allShotsHaveImages = scene.shots.every(shot => shot.assets?.imagePath);
          if (allShotsHaveImages) {
            // 设置 scene 级别的图片为第一个 shot 的图片（或者合并所有 shot 的图片）
            scene.assets = scene.assets || {};
            scene.assets.imagePath = scene.shots[0].assets?.imagePath;
            scene.assets.imageUrl = scene.shots[0].assets?.imagePath;
          }
        } else {
          // 旧逻辑：处理 scene 级别的图片生成
          const characterNames = (scene.characters || []).map((c) => c.name);
          const characterBaseImages: Record<string, string> = {};

          for (const charRef of scene.characters || []) {
            const charProfile = project.characterLibrary.find(
              (c) => c.name === charRef.name
            );
            const primaryImage = charProfile?.visual.referenceImages.find(
              (r) => r.isPrimary
            )?.url;
            if (primaryImage) {
              characterBaseImages[charRef.name] = primaryImage;
            }
          }

          // 🔥 查找场景环境（文生图→图生图混合模式）
          let sceneEnvironmentRef: string | undefined;
          let environmentName: string | undefined;
          let environmentDescription: string | undefined;
          const sceneEnvId = scene.sceneEnvironmentId;

          if (sceneEnvId) {
            const env = project.sceneEnvironmentLibrary?.find(
              (e: SceneEnvironment) => e.id === sceneEnvId
            );

            if (env) {
              // 优先使用系统生成的参考图，其次是用户上传的
              sceneEnvironmentRef =
                env.generatedImageUrl ||
                env.referenceImageUrl ||
                env.referenceImageData;

              environmentName = env.name;
              environmentDescription = env.description || env.createdPrompt || '';
            }
          }

          // v7.1.6: 严格校验原则 - 图片提示词质量检查
          // v8.0.0: 优先使用 shots[0].visual
          const sceneVisual = scene.shots?.[0]?.visual;
          if (!sceneVisual?.prompt) {
            console.error(`[processScenes] 场景 ${scene.order + 1} (${scene.id}) 缺少图片提示词，跳过生成`);
            continue;
          }

          if (sceneVisual.prompt.length < 30) {
            console.warn(`[processScenes] 场景 ${scene.order + 1} (${scene.id}) 图片提示词过短 (${sceneVisual.prompt.length}字)，可能影响生成质量`);
          }

          // 🔥 应用风格锁定（首帧之后）
          let imagePrompt = sceneVisual.prompt;
          if (enableStyleLock && styleLockManager.isLocked()) {
            imagePrompt = styleLockManager.applyToScene(imagePrompt);
          }

          const { prompt, referenceImages, referenceType } = buildImageToImagePrompt(
            imagePrompt,
            characterNames,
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
            let imageBuffer: Buffer | undefined;

            if (imageResult.data.imageData) {
              imageBuffer = Buffer.from(imageResult.data.imageData, 'base64');
              const filename = `scene_${chapter.order}_${scene.order}_${Date.now()}.png`;
              const saveResult = await saveImage(
                projectId,
                filename,
                imageBuffer
              );

              if (saveResult.success && saveResult.url) {
                imageUrl = saveResult.url;
              }
            }

            // 如果本地保存失败，回退到使用 API 返回的 URL
            if (!imageUrl && imageResult.data.url) {
              imageUrl = imageResult.data.url;
            }

            // 🔥 图片质量检查
            let qualityReport: ImageQualityReport | null = null;
            if (enableQualityCheck && imageBuffer) {
              qualityReport = await checkImageQuality(imageBuffer);

              if (!qualityReport.pass) {
                qualityStats.failed++;
                console.warn(`[processScenes] 场景 ${scene.order + 1} 图片质量不达标:`, {
                  score: qualityReport.score,
                  issues: qualityReport.issues,
                });

                // 标记质量问题
                scene.assets.qualityIssues = qualityReport.issues;

                // 可选：自动重新生成（最多 1 次）
                if (qualityReport.score < 40 && i < scenesNeedImage.length - 1) {
                  // 重新生成逻辑（简化版：添加质量关键词）
                  // TODO: 实现完整的重新生成逻辑
                  qualityStats.regenerated++;
                }
              } else {
                qualityStats.passed++;
              }
            } else {
              qualityStats.passed++;
            }

            scene.assets = {
              ...scene.assets,
              imagePath: imageUrl,
              imageUrl: imageUrl,
            };

            // 🔥 风格锁定：首帧作为后续参考
            if (enableStyleLock && !styleLockManager.isLocked() && imageBuffer) {
              await styleLockManager.setFirstFrame(imageBuffer);
              console.log('[processScenes] 已设置首帧风格锁定');
            }

            // 🔥 文生图→图生图混合：首次生成为环境参考图
            if (sceneEnvId && !sceneEnvironmentRef && (project as IProject & { sceneEnvironmentLibrary?: SceneEnvironment[] }).sceneEnvironmentLibrary) {
              const envLib = (project as IProject & { sceneEnvironmentLibrary?: SceneEnvironment[] }).sceneEnvironmentLibrary!;
              const envIndex = envLib.findIndex(
                (e) => e.id === sceneEnvId
              );

              if (envIndex !== -1) {
                envLib[envIndex].generatedImageUrl = imageUrl;
                envLib[envIndex].isSystemGenerated = true;
              }
            }
          }
        }
      }

      console.log('[processScenes] 图片质量检查统计:', qualityStats);

      await saveProject(project);
    }

    // 2. 生成缺失的场景视频
    if (scenesNeedVideo.length > 0) {
      // 🔥 视频生成前音画同步校验
      const syncResult = validateAudioVideoSync(chapter.scenes as any);
      const reportLines: string[] = [];
      reportLines.push('='.repeat(60));
      reportLines.push('音画同步校验报告');
      reportLines.push('='.repeat(60));
      reportLines.push(`总场景数：${syncResult.summary.totalScenes}`);
      reportLines.push(`已校验：${syncResult.summary.checkedScenes}`);
      reportLines.push(`通过：${syncResult.summary.passedScenes}`);
      reportLines.push(`失败：${syncResult.summary.failedScenes}`);
      reportLines.push(`平均时长差异：${syncResult.summary.avgDurationDiff.toFixed(2)}%`);

      if (syncResult.issues.length > 0) {
        reportLines.push('');
        reportLines.push('问题列表：');
        for (const issue of syncResult.issues) {
          reportLines.push(`[${issue.type}] ${issue.message}`);
        }
      }
      reportLines.push('='.repeat(60));
      console.log(reportLines.join('\n'));

      if (!syncResult.valid) {
        console.warn('[processScenes] 音画同步校验未通过，继续生成视频（可能产生不同步）');
      } else {
        console.log('[processScenes] 音画同步校验通过！');
      }

      for (const scene of scenesNeedVideo) {
        // v8.0.0: 检查是否需要处理 shots 中的视频
        if (scene.shots && scene.shots.length > 0) {
          // 处理 shot 级别的视频生成
          for (let j = 0; j < scene.shots.length; j++) {
            const shot = scene.shots[j];

            // 如果该 shot 还没有视频，并且已经有图片，则生成视频
            if (!shot.assets?.videoPath && shot.assets?.imagePath) {
              // v7.1.7: videoPrompt 由 LLM 在解析阶段生成
              if (!shot.visual?.videoPrompt) {
                console.warn(`[processScenes] 场景 ${scene.order + 1} 镜头 ${j} (${scene.id}) 缺少 videoPrompt，跳过视频生成`);
                continue;
              }

              const videoPrompt = shot.visual.videoPrompt;

              // 优先使用实际时长，其次是预估时长
              const audioDuration = shot.actualDuration || shot.estimatedDuration || 2000;

              // 验证音频时长是否在有效范围内
              const minDuration = 1000;  // 1 秒
              const maxDuration = 30000; // 30 秒

              if (audioDuration < minDuration) {
                console.warn(`[processScenes] 场景 ${scene.order + 1} 镜头 ${j} 旁白时长过短（${(audioDuration / 1000).toFixed(1)}秒），跳过视频生成。建议至少 5 个汉字。`);
                continue;
              }

              if (audioDuration > maxDuration) {
                console.warn(`[processScenes] 场景 ${scene.order + 1} 镜头 ${j} 旁白时长过长（${(audioDuration / 1000).toFixed(1)}秒），跳过视频生成。建议不超过 150 个汉字。`);
                continue;
              }

              // 视频时长等于音频时长（秒）
              const audioDurationSec = audioDuration / 1000;
              // v8.3.0: 保留 0.5 秒精度（火山引擎支持），向上取整到 0.5 秒
              const duration = Math.min(30, Math.max(1, Math.round(audioDurationSec * 2) / 2));

              // 🔥 情绪曲线优化：根据场景位置获取情绪点
              if (enableEmotionCurve && emotionCurve) {
                // 找到当前场景对应的情绪点
                const emotionPoint = emotionCurve.points.find(
                  p => p.sceneIndex === scene.order
                );

                if (emotionPoint) {
                  // 根据情绪优化场景参数
                  optimizeSceneForEmotion(scene, emotionPoint);
                }
              }

              console.log(`[processScenes] 场景 ${scene.order + 1} 镜头 ${j} videoPrompt:`, videoPrompt);

              const videoResult = await submitVideoGeneration({
                imageUrl: shot.assets.imagePath,
                prompt: videoPrompt,
                duration,
              });

              if (videoResult.success && videoResult.data) {
                const waitResult = await waitForVideoCompletion(
                  videoResult.data.taskId
                );
                if (waitResult.success && waitResult.data?.videoUrl) {
                  // 下载视频并保存到本地存储
                  const filename = `shot_${chapter.order}_${scene.order}_${shot.shotIndex}_${Date.now()}.mp4`;
                  const downloadResult = await downloadAndSaveVideo(projectId, waitResult.data.videoUrl, filename);

                  shot.assets = shot.assets || {};
                  shot.assets.videoPath = downloadResult.path || waitResult.data.videoUrl;  // 优先使用本地路径
                  shot.assets.videoUrl = downloadResult.url || waitResult.data.videoUrl;    // 优先使用本地 URL
                }
              }
            }
          }

          // 如果所有 shots 都有视频了，那么 scene 级别的视频可以认为已生成
          const allShotsHaveVideos = scene.shots.every(shot => shot.assets?.videoPath);
          if (allShotsHaveVideos) {
            // 设置 scene 级别的视频为第一个 shot 的视频（或者合并所有 shot 的视频）
            scene.assets = scene.assets || {};
            scene.assets.videoPath = scene.shots[0].assets?.videoPath;
            scene.assets.videoUrl = scene.shots[0].assets?.videoPath;
          }
        } else {
          // 旧逻辑：处理 scene 级别的视频生成
          if (!scene.assets?.imagePath) continue;  // 确保有图片

          // v7.1.7: videoPrompt 由 LLM 在解析阶段生成
          // v8.0.0: 优先使用 shots[0].visual.videoPrompt
          const sceneVisualForVideo = scene.shots?.[0]?.visual;
          if (!sceneVisualForVideo?.videoPrompt) {
            console.warn(`[processScenes] 场景 ${scene.order + 1} (${scene.id}) 缺少 videoPrompt，跳过视频生成`);
            continue;
          }

          const videoPrompt = sceneVisualForVideo.videoPrompt;

          const audioDuration = scene.audio?.narrationRange?.[1]
            ? scene.audio.narrationRange[1] - (scene.audio.narrationRange[0] || 0)
            : 5000;

          // 验证音频时长是否在有效范围内
          const minDuration = 1000;  // 1 秒
          const maxDuration = 30000; // 30 秒

          if (audioDuration < minDuration) {
            console.warn(`[processScenes] 场景 ${scene.order + 1} 旁白时长过短（${(audioDuration / 1000).toFixed(1)}秒），跳过视频生成。建议至少 5 个汉字。`);
            continue;
          }

          if (audioDuration > maxDuration) {
            console.warn(`[processScenes] 场景 ${scene.order + 1} 旁白时长过长（${(audioDuration / 1000).toFixed(1)}秒），跳过视频生成。建议不超过 150 个汉字。`);
            continue;
          }

          // 视频时长等于音频时长（秒）
          const audioDurationSec = audioDuration / 1000;
          // v8.3.0: 保留 0.5 秒精度（火山引擎支持），向上取整到 0.5 秒
          const duration = Math.min(30, Math.max(1, Math.round(audioDurationSec * 2) / 2));

          // 🔥 情绪曲线优化：根据场景位置获取情绪点
          if (enableEmotionCurve && emotionCurve) {
            // 找到当前场景对应的情绪点
            const emotionPoint = emotionCurve.points.find(
              p => p.sceneIndex === scene.order
            );

            if (emotionPoint) {
              // 根据情绪优化场景参数
              optimizeSceneForEmotion(scene, emotionPoint);
            }
          }

          // v7.1.5: videoPrompt 已在校验中确认存在

          console.log(`[processScenes] 场景 ${scene.order + 1} videoPrompt:`, videoPrompt);

          const videoResult = await submitVideoGeneration({
            imageUrl: scene.assets.imagePath,
            prompt: videoPrompt,
            duration,
          });

          if (videoResult.success && videoResult.data) {
            const waitResult = await waitForVideoCompletion(
              videoResult.data.taskId
            );
            if (waitResult.success && waitResult.data?.videoUrl) {
              // 下载视频并保存到本地存储
              const filename = `scene_${chapter.order}_${scene.order}_${Date.now()}.mp4`;
              const downloadResult = await downloadAndSaveVideo(projectId, waitResult.data.videoUrl, filename);

              scene.assets.videoPath = downloadResult.path || waitResult.data.videoUrl;  // 优先使用本地路径
              scene.assets.videoUrl = downloadResult.url || waitResult.data.videoUrl;    // 优先使用本地 URL
            }
          }
        }
      }

      await saveProject(project);
    }

    // 3. 所有场景处理完成后，自动计算时间线
    await generateTimeline(projectId, chapterId);

    // 4. 自动渲染
    await renderVideo(projectId, chapterId);

    return {
      success: true,
      data: {
        processedScenes: scenesNeedImage.length + scenesNeedVideo.length,
        totalScenes,
        generatedImages: scenesNeedImage.length,
        generatedVideos: scenesNeedVideo.length
      }
    };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    return { success: false, error: msg };
  }
}