import path from 'path';
import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db/mongoose';
import { Project } from '@/lib/db/models/Project';
import type { IChapter } from '@/lib/db/models/Chapter';
import {
  renderFinalVideo,
  SceneRenderInput,
  RenderConfig,
} from '@/lib/services/render';
import { calculateTimeline } from '@/lib/utils/timeline';
import { STORAGE_BASE } from '@/lib/services/storage';

interface RouteParams {
  params: Promise<{ id: string }>;
}

/**
 * 将 URL 路径转换为本地文件路径
 * 例如：/storage/videos/xxx/scene.mp4 → /Users/dcy/ai-video/storage/videos/xxx/scene.mp4
 * 例如：http://localhost:3000/storage/videos/xxx/scene.mp4 → /Users/dcy/ai-video/storage/videos/xxx/scene.mp4
 * 例如：storage/videos/xxx/scene.mp4 → /Users/dcy/ai-video/storage/videos/xxx/scene.mp4
 */
function convertUrlToPath(urlOrPath: string | undefined): string {
  if (!urlOrPath) return '';

  // 如果已经是绝对路径（且不是 storage 相关），直接返回
  if (urlOrPath.startsWith('/') && !urlOrPath.includes('/storage') && !urlOrPath.startsWith('storage')) {
    return urlOrPath;
  }

  // 移除 http://localhost:3000 前缀
  let relativePath = urlOrPath.replace(/^https?:\/\/[^/]+/, '');

  // 移除 /storage 或 ./storage 或 storage 前缀（支持多种格式）
  relativePath = relativePath.replace(/^\.?\/?storage\/?/, '');

  // 确保路径以 / 开头
  if (!relativePath.startsWith('/')) {
    relativePath = '/' + relativePath;
  }

  // 转换为绝对路径（STORAGE_BASE 已经包含 storage 目录）
  return path.join(STORAGE_BASE, relativePath);
}

/**
 * POST /api/render/[id]
 * 渲染章节视频
 *
 * Query: projectId (required)
 * Body: { config?: Partial<RenderConfig> }
 */
export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    const { id: chapterId } = await params;
    const url = new URL(request.url);
    const projectId = url.searchParams.get('projectId');

    if (!projectId) {
      return NextResponse.json(
        { success: false, error: '缺少 projectId 参数' },
        { status: 400 }
      );
    }

    const body = await request.json().catch(() => ({}));

    await connectDB();

    // 从 Project 中获取章节数据（章节存储在 Project 的 chapters 数组中）
    console.log('[render] 查询项目:', { chapterId, projectId });
    const project = await Project.findById(projectId);
    
    if (!project) {
      return NextResponse.json(
        { success: false, error: '项目不存在' },
        { status: 404 }
      );
    }

    // 从 chapters 数组中找到目标章节
    const chapter = project.chapters.find((c: IChapter) => c.id === chapterId);
    console.log('[render] 查询结果:', chapter ? `找到章节 ${chapter.title}` : '未找到章节');
    
    if (!chapter) {
      return NextResponse.json(
        { success: false, error: '章节不存在' },
        { status: 404 }
      );
    }

    // 场景数据存储在 chapter.scenes 数组中
    let scenes = chapter.scenes;

    // 检测并计算时间线（如果缺失）
    const scenesMissingTimeline = scenes.filter(s => 
      s.timeline?.finalStart === undefined || 
      s.timeline?.finalStart === null || 
      s.timeline?.finalStart === 0 ||
      s.timeline?.finalEnd === undefined || 
      s.timeline?.finalEnd === null ||
      s.timeline?.finalEnd === 0
    );
    
    console.log('[render] 缺少时间线的场景数:', scenesMissingTimeline.length, '/', scenes.length);
    
    if (scenesMissingTimeline.length > 0) {
      console.log('[render] 检测到场景缺少时间线，正在自动计算...');
      const scenesWithTimeline = calculateTimeline(scenes as any);
      
      // 更新 scenes 数组
      scenes = scenesWithTimeline as any;
      
      console.log('[render] 计算后的时间线:', scenes.map(s => ({ id: s.id, timeline: s.timeline })));
      
      // 保存到数据库
      const chapterIndex = project.chapters.findIndex((c: IChapter) => c.id === chapterId);
      if (chapterIndex !== -1) {
        project.chapters[chapterIndex].scenes = scenes as any;
        await project.save();
        console.log('[render] 时间线已保存到数据库');
      }
    } else {
      console.log('[render] 所有场景已有时间线:', scenes.map(s => ({ id: s.id, timeline: s.timeline })));
    }

    if (scenes.length === 0) {
      return NextResponse.json(
        { success: false, error: '章节没有场景可渲染' },
        { status: 400 }
      );
    }

    // 检查场景是否都有视频
    const scenesWithoutVideo = (scenes as IChapter['scenes']).filter(
      s => !s.assets?.videoUrl
    );
    if (scenesWithoutVideo.length > 0) {
      return NextResponse.json(
        {
          success: false,
          error: `有 ${scenesWithoutVideo.length} 个场景尚未生成视频`,
          details: scenesWithoutVideo.map(s => ({
            id: s.id,
            order: s.order,
            narration: typeof s.narration === 'string' ? s.narration?.substring(0, 50) : s.narration?.text?.substring(0, 50),
          })),
        },
        { status: 400 }
      );
    }

    // 构建场景渲染输入
    const sceneInputs: SceneRenderInput[] = (scenes as IChapter['scenes'])
      .filter(scene => scene.assets?.videoPath || scene.assets?.videoUrl)
      .map((scene, i) => {
        // 计算场景的旁白开始时间（用于转换角色音频的相对时间）
        const sceneNarrationStart = scene.audio?.narrationRange?.[0] ?? 0;

        // 计算角色音频的相对时间（相对于裁剪后的旁白开始时间）
        const characterAudioPaths = scene.audio?.characterPieces?.map(
          p => ({
            characterId: p.name,
            // 转换路径为本地文件路径
            path: convertUrlToPath(p.path),
            // 转换为相对于"裁剪后的旁白"开始时间（确保非负）
            startMs: Math.max(0, (p.startTime ?? 0) - sceneNarrationStart),
            endMs: Math.max(0, ((p.startTime ?? 0) + (p.duration ?? 0)) - sceneNarrationStart),
          })
        );

        // 计算时长（确保非负）
        const duration = Math.max(
          0,
          (scene.timeline?.finalEnd ?? 0) - (scene.timeline?.finalStart ?? 0)
        );

        // 计算旁白裁剪时长（毫秒）
        // 最后一个场景不指定时长，让旁白自然播放到结束（保留余音）
        const isLastScene = i === scenes.length - 1;
        const narrationTrimDuration = !isLastScene && scene.audio?.narrationRange?.[1] != null && scene.audio?.narrationRange?.[0] != null
          ? scene.audio.narrationRange[1] - scene.audio.narrationRange[0]
          : undefined;

        return {
          sceneId: scene.id,
          videoPath: convertUrlToPath(scene.assets!.videoPath || scene.assets!.videoUrl),
          narrationPath: convertUrlToPath(chapter.audio?.narrationPath),
          characterAudioPaths,
          duration,
          startTime: scene.timeline?.finalStart ?? 0,
          narrationTrimStart: sceneNarrationStart,
          narrationTrimDuration,
        };
      });

    // 确保输出目录存在
    const { ensureDir } = await import('@/lib/services/storage');
    const outputDir = path.join(STORAGE_BASE, 'videos', projectId);
    await ensureDir(outputDir);

    // 从环境变量获取默认分辨率，默认为 1920x1080 (16:9 横屏)
    const defaultWidth = parseInt(process.env.IMAGE_GENERATION_WIDTH || '1920', 10);
    const defaultHeight = parseInt(process.env.IMAGE_GENERATION_HEIGHT || '1080', 10);

    // 构建渲染配置（使用绝对路径）
    const outputPath = path.join(STORAGE_BASE, 'videos', projectId, `${chapterId}_final.mp4`);
    const config: RenderConfig = {
      outputPath,
      // 分辨率：环境变量 > 请求参数 > 默认值
      width: body.config?.width ?? defaultWidth,
      height: body.config?.height ?? defaultHeight,
      fps: body.config?.fps ?? 30,
      videoBitrate: body.config?.videoBitrate ?? '8M',
      audioBitrate: body.config?.audioBitrate ?? '192k',
      watermarkPath: body.config?.watermarkPath,
      watermarkPosition: body.config?.watermarkPosition,
      watermarkOpacity: body.config?.watermarkOpacity,
      backgroundMusicPath: body.config?.backgroundMusicPath,
      backgroundMusicVolume: body.config?.backgroundMusicVolume ?? 0.3,
      subtitlePath: body.config?.subtitlePath,
      format: body.config?.format ?? 'mp4',
      timeout: body.config?.timeout ?? 300000,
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

    // 更新 Project 中章节的渲染结果
    const chapterIndex = project.chapters.findIndex((c: IChapter) => c.id === chapterId);
    if (chapterIndex !== -1) {
      project.chapters[chapterIndex].assets = project.chapters[chapterIndex].assets || {};
      // videoPath 已经是绝对路径，需要转换为相对路径存储
      const relativePath = videoPath.replace(process.env.STORAGE_PATH || './storage', '');
      project.chapters[chapterIndex].assets!.videoPath = relativePath.startsWith('/') ? relativePath : '/' + relativePath;
      project.chapters[chapterIndex].assets!.videoUrl = `/storage${relativePath}`;
      await project.save();
    }

    return NextResponse.json({
      success: true,
      data: {
        videoPath,
      },
    });

  } catch (error) {
    console.error('渲染失败:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : '渲染失败',
      },
      { status: 500 }
    );
  }
}

/**
 * GET /api/render/[id]
 * 获取章节渲染状态
 */
export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const { id: chapterId } = await params;
    const url = new URL(request.url);
    const projectId = url.searchParams.get('projectId');

    if (!projectId) {
      return NextResponse.json(
        { success: false, error: '缺少 projectId 参数' },
        { status: 400 }
      );
    }

    await connectDB();

    const project = await Project.findById(projectId).select('chapters').lean();

    if (!project) {
      return NextResponse.json(
        { success: false, error: '项目不存在' },
        { status: 404 }
      );
    }

    const chapter = project.chapters.find((c: IChapter) => c.id === chapterId);

    if (!chapter) {
      return NextResponse.json(
        { success: false, error: '章节不存在' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: {
        videoPath: chapter.assets?.videoPath,
        videoUrl: chapter.assets?.videoUrl,
      },
    });

  } catch (error) {
    console.error('获取渲染状态失败:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : '获取渲染状态失败',
      },
      { status: 500 }
    );
  }
}
