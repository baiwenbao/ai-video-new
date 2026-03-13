import { getProjectAndChapter, saveProject } from './utils';
import { renderFinalVideo, SceneRenderInput, RenderConfig } from '@/lib/services/render';
import { calculateTimeline } from '@/lib/utils/timeline';
import { ensureDir } from '@/lib/services/storage';
import type { Scene } from '@/types';
import path from 'path';

/**
 * 渲染最终视频（v7.1.0 - 自动计算时间线）
 *
 * 设计原则：
 * - 不再依赖状态，直接检查场景字段
 * - 自动计算时间线，无需单独操作
 *
 * @param projectId 项目 ID
 * @param chapterId 章节 ID
 */
export async function renderVideo(
  projectId: string,
  chapterId: string
): Promise<void> {
  try {
    const result = await getProjectAndChapter(projectId, chapterId);
    if (!result) {
      throw new Error('Project or chapter not found');
    }

    const { project, chapter } = result;

    // 验证场景视频已生成
    const scenesWithVideo = chapter.scenes.filter(s => s.assets?.videoPath);
    if (scenesWithVideo.length !== chapter.scenes.length) {
      throw new Error('请先生成所有场景视频');
    }

    // 自动计算时间线（如果没有或不完全）
    // 注意：timeline.finalStart 和 finalEnd 为 0 也表示未计算
    const scenesMissingTimeline = chapter.scenes.filter(s =>
      s.timeline?.finalStart === undefined ||
      s.timeline?.finalStart === null ||
      s.timeline?.finalStart === 0 ||
      s.timeline?.finalEnd === undefined ||
      s.timeline?.finalEnd === null ||
      s.timeline?.finalEnd === 0
    );

    console.log('[renderVideo] 缺少时间线的场景数:', scenesMissingTimeline.length, '/', chapter.scenes.length);

    if (scenesMissingTimeline.length > 0) {
      console.log('[renderVideo] 检测到场景缺少时间线，正在自动计算...');
      console.log('[renderVideo] 原始场景数据:', chapter.scenes.map(s => ({ id: s.id, timeline: s.timeline })));

      const scenesWithTimeline = calculateTimeline(
        chapter.scenes as unknown as Scene[]
      );

      console.log('[renderVideo] 计算后的时间线:', scenesWithTimeline.map(s => ({ id: s.id, timeline: s.timeline })));

      // 转换为普通对象，避免 Mongoose 文档问题
      const plainScenes = scenesWithTimeline.map(s => ({
        id: s.id,
        order: s.order,
        globalOrder: s.globalOrder,
        sceneEnvironmentId: s.sceneEnvironmentId,
        narration: s.narration,
        shots: s.shots,

        characters: s.characters,
        soundEffects: s.soundEffects,
        audio: s.audio,
        timeline: s.timeline,
        assets: s.assets,
        totalDuration: s.totalDuration,
      }));

      // 直接使用 MongoDB 更新 chapters 数组中的 scenes
      const { Project } = await import('@/lib/db/models/Project');
      const updateResult = await Project.updateOne(
        { _id: project._id, 'chapters.id': chapterId },
        { $set: { 'chapters.$.scenes': plainScenes } }
      );

      console.log('[renderVideo] MongoDB 更新结果:', updateResult);
      console.log('[renderVideo] 更新后的场景数:', plainScenes.length);

      // 更新内存中的 chapter 对象
      chapter.scenes = scenesWithTimeline as unknown as typeof chapter.scenes;

      console.log('[renderVideo] 时间线计算完成');
    } else {
      console.log('[renderVideo] 所有场景已有时间线:', chapter.scenes.map(s => ({ id: s.id, timeline: s.timeline })));
    }

    console.log('[renderVideo] 最终用于渲染的场景时间线:', chapter.scenes.map(s => ({
      id: s.id,
      timeline: s.timeline,
      duration: s.timeline?.finalEnd - s.timeline?.finalStart
    })));

    // 构建场景渲染输入
    const sceneInputs: SceneRenderInput[] = chapter.scenes
      .filter(scene => scene.assets?.videoPath)
      .map(scene => {
        // 计算场景的旁白开始时间（用于转换角色音频的相对时间）
        const sceneNarrationStart = scene.audio?.narrationRange?.[0] ?? 0;

        const characterAudioPaths = scene.audio?.characterPieces?.map(
          p => {
            const relativeStart = (p.startTime ?? 0) - sceneNarrationStart;
            const relativeEnd = ((p.startTime ?? 0) + (p.duration ?? 0)) - sceneNarrationStart;
            console.log('[videoRenderer] 角色音频时间转换:', {
              character: p.name,
              originalStart: p.startTime,
              narrationStart: sceneNarrationStart,
              relativeStart,
              relativeEnd
            });
            return {
              characterId: p.name,
              path: p.path,
              startMs: relativeStart,
              endMs: relativeEnd,
            };
          }
        );

        let currentShotStartMs = 0;
        const sfxAudioPaths: { path: string; startMs: number; endMs: number }[] = [];
        if (scene.shots) {
          scene.shots.forEach(shot => {
            const shotDurationMs = shot.actualDuration || shot.estimatedDuration || 2000;
            if (shot.soundEffectAudioPath) {
              // Sound effects are perfectly aligned with the visual start of the shot
              sfxAudioPaths.push({
                path: shot.soundEffectAudioPath,
                startMs: currentShotStartMs,
                endMs: currentShotStartMs + (shot.soundEffectDuration || 2000),
              });
            }
            currentShotStartMs += shotDurationMs;
          });
        }

        return {
          sceneId: scene.id,
          videoPath: scene.assets!.videoPath as string,
          narrationPath: chapter.audio?.narrationPath,
          characterAudioPaths,
          sfxAudioPaths,
          duration: (scene.timeline?.finalEnd ?? 0) - (scene.timeline?.finalStart ?? 0),
          startTime: scene.timeline?.finalStart ?? 0,
          narrationTrimStart: sceneNarrationStart,
          narrationTrimDuration: (scene.audio?.narrationRange?.[1] ?? 0) - sceneNarrationStart,  // 旁白时长（毫秒）
        };
      });

    console.log('[videoRenderer] sceneInputs 详情:', sceneInputs.map(s => ({
      sceneId: s.sceneId,
      duration: s.duration,
      startTime: s.startTime,
      narrationTrimStart: s.narrationTrimStart,
      narrationTrimDuration: s.narrationTrimDuration,
      characterCount: s.characterAudioPaths?.length || 0
    })));

    // 确保输出目录存在
    const outputDir = path.join(process.cwd(), 'storage', 'videos', projectId);
    await ensureDir(outputDir);

    // 构建渲染配置
    const config: RenderConfig = {
      outputPath: path.join('storage', 'videos', projectId, `${chapterId}_final.mp4`),
      width: 1920,
      height: 1080,
      fps: 30,
      videoBitrate: '8M',
      audioBitrate: '192k',
      format: 'mp4',
      timeout: 300000, // 5 分钟超时
    };

    // 执行渲染
    const videoPath = await renderFinalVideo(
      projectId,
      sceneInputs,
      config,
      (progress, message) => {
        console.log(`[Render ${chapterId}] ${progress.toFixed(1)}%: ${message}`);
      }
    );

    // 更新章节的视频路径
    const chapterIndex = project.chapters.findIndex(c => c.id === chapterId);
    if (chapterIndex !== -1) {
      project.chapters[chapterIndex].assets = project.chapters[chapterIndex].assets || {};
      project.chapters[chapterIndex].assets!.videoPath = videoPath;
      project.chapters[chapterIndex].assets!.videoUrl = `/storage/videos/${projectId}/${path.basename(videoPath)}`;
    }

    await saveProject(project);

    console.log('[renderVideo] 章节视频渲染完成:', videoPath);
  } catch (error) {
    console.error('[renderVideo] 渲染失败:', error);
    throw error;
  }
}
