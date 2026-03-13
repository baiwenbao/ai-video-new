import path from 'path';
import { unlink } from 'fs/promises';
import { mkdir } from 'fs/promises';
import { composeScene } from './sceneComposer';
import { concatScenes } from './sceneConcatenator';
import { addWatermark, addSubtitles, addBackgroundMusic } from './effects';
import { adjustVideo } from './transformers';
import { execFFmpeg } from '@/lib/utils/ffmpegExec';
import type { SceneRenderInput, RenderConfig, RenderProgressCallback } from './types';

/**
 * 最终渲染 - 分场景混合方案
 *
 * 1. 场景合成：裁剪旁白 + 混合角色音
 * 2. 拼接视频：连接所有场景（含音频）
 * 3. 后期处理：水印、字幕、背景音乐
 *
 * v7.2.0 优化：
 * - 支持对话分镜的口型同步
 * - 对话分镜使用静态镜头聚焦角色面部
 */
export async function renderFinalVideo(
  _projectId: string,
  scenes: SceneRenderInput[],
  config: RenderConfig,
  onProgress?: RenderProgressCallback
): Promise<string> {
  const baseSteps = scenes.length + 2;
  const extraSteps = [
    config.watermarkPath,
    config.subtitlePath,
    config.backgroundMusicPath,
  ].filter(Boolean).length;
  const totalSteps = baseSteps + extraSteps;

  let currentStep = 0;
  const tempFiles: string[] = [];

  const updateProgress = (message: string) => {
    currentStep++;
    const percent = Math.min(100, Math.floor((currentStep / totalSteps) * 100));
    onProgress?.(percent, message);
  };

  const cleanup = async () => {
    for (const file of tempFiles) {
      try {
        await unlink(file);
      } catch (error) {
        console.warn('[renderFinalVideo] 清理临时文件失败:', file, error instanceof Error ? error.message : error);
      }
    }
  };

  try {
    const sceneOutputs: string[] = [];
    const tempDir = path.dirname(config.outputPath);
    const timeout = config.timeout || 300000;

    await mkdir(tempDir, { recursive: true });

    // 1. 场景合成：每个场景独立混合旁白 + 角色音
    for (let i = 0; i < scenes.length; i++) {
      const scene = scenes[i];
      const sceneOutput = path.join(tempDir, `scene_${i}.mp4`);
      tempFiles.push(sceneOutput);

      // v7.2.0: 检测是否为对话分镜
      const isDialogueScene = scene.sceneType === 'dialogue';

      console.log('[renderFinalVideo] processing scene:', {
        index: i,
        sceneId: scene.sceneId,
        sceneType: scene.sceneType || 'narration',
        isDialogueScene,
        hasDialogueScene: !!scene.dialogueScene,
        duration: scene.duration,
      });

      await composeScene({
        videoPath: scene.videoPath,
        narrationPath: scene.narrationPath,
        characterAudioPaths: scene.characterAudioPaths?.map((c) => ({
          path: c.path,
          startMs: c.startMs,
          endMs: c.endMs,
        })),
        sfxAudioPaths: scene.sfxAudioPaths?.map((s) => ({
          path: s.path,
          startMs: s.startMs,
          endMs: s.endMs,
        })),
        outputPath: sceneOutput,
        duration: scene.duration,
        narrationTrimStart: scene.narrationTrimStart,
        narrationTrimDuration: scene.narrationTrimDuration,
        // v7.2.0: 对话分镜使用特殊处理
        isDialogueScene,
        dialogueScene: scene.dialogueScene ? {
          characterName: scene.dialogueScene.characterName,
          expression: scene.dialogueScene.expression,
        } : undefined,
      }, {
        narrationVolume: 1.0,
        characterVolume: 0.8,
        timeout
      });

      sceneOutputs.push(sceneOutput);
      updateProgress(`合成场景 ${i + 1}/${scenes.length}`);
    }

    // 2. 拼接视频（含音频）
    const concatenatedPath = path.join(tempDir, 'concatenated.mp4');
    tempFiles.push(concatenatedPath);
    await concatScenes(sceneOutputs, concatenatedPath, undefined, timeout);
    updateProgress('连接场景');

    let currentPath = concatenatedPath;

    if (config.watermarkPath) {
      const watermarkedPath = path.join(tempDir, 'watermarked.mp4');
      tempFiles.push(watermarkedPath);
      await addWatermark(
        currentPath,
        watermarkedPath,
        config.watermarkPath,
        config.watermarkPosition,
        config.watermarkOpacity,
        timeout
      );
      currentPath = watermarkedPath;
      updateProgress('添加水印');
    }

    if (config.subtitlePath) {
      const subtitledPath = path.join(tempDir, 'subtitled.mp4');
      tempFiles.push(subtitledPath);
      await addSubtitles(currentPath, subtitledPath, config.subtitlePath, undefined, timeout);
      currentPath = subtitledPath;
      updateProgress('添加字幕');
    }

    if (config.backgroundMusicPath) {
      const withMusicPath = path.join(tempDir, 'with_music.mp4');
      tempFiles.push(withMusicPath);
      await addBackgroundMusic(
        currentPath,
        withMusicPath,
        config.backgroundMusicPath,
        config.backgroundMusicVolume,
        timeout
      );
      currentPath = withMusicPath;
      updateProgress('添加背景音乐');
    }

    if (config.width || config.height || config.fps || config.videoBitrate) {
      await adjustVideo(currentPath, config.outputPath, {
        width: config.width,
        height: config.height,
        fps: config.fps,
        bitrate: config.videoBitrate,
      }, timeout);
    } else {
      // 如果没有指定配置，从环境变量获取分辨率进行缩放
      const envWidth = process.env.IMAGE_GENERATION_WIDTH;
      const envHeight = process.env.IMAGE_GENERATION_HEIGHT;

      if (envWidth && envHeight) {
        await adjustVideo(currentPath, config.outputPath, {
          width: parseInt(envWidth, 10),
          height: parseInt(envHeight, 10),
        }, timeout);
      } else {
        await execFFmpeg(['-y', '-i', currentPath, '-c', 'copy', '-shortest', config.outputPath], { timeout });
      }
    }

    updateProgress('渲染完成');

    return config.outputPath;
  } finally {
    await cleanup();
  }
}
