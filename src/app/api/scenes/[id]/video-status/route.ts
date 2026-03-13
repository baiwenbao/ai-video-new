import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db/mongoose';
import { projectRepository } from '@/lib/db/repositories/ProjectRepository';
import { getVideoTaskStatus, waitForVideoCompletion } from '@/lib/volcengine/video';
import { getFirstChapterScenes } from '@/lib/utils/projectCompat';
import { saveVideo } from '@/lib/services/storage';
import axios from 'axios';

// 类型辅助：允许访问 Mongoose 文档中的扩展字段
type SceneAssetsWithTask = {
  imagePath?: string;
  imageUrl?: string;
  videoPath?: string;
  videoUrl?: string;
  audioUrl?: string;
  videoTaskId?: string;
  videoStatus?: 'pending' | 'running' | 'completed' | 'failed';
};

/**
 * 查询视频生成任务状态
 * 
 * 请求参数：
 * - projectId: 项目 ID
 * 
 * 返回：
 * - taskId: 任务 ID
 * - status: 任务状态 (pending | running | completed | failed)
 * - videoUrl: 视频 URL（完成后）
 * - error: 错误信息（失败时）
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await connectDB();
    const { id: sceneId } = await params;
    const { searchParams } = new URL(request.url);
    const projectId = searchParams.get('projectId');

    if (!projectId) {
      return NextResponse.json(
        { success: false, error: '缺少 projectId 参数' },
        { status: 400 }
      );
    }

    const project = await projectRepository.findById(projectId);
    if (!project) {
      return NextResponse.json(
        { success: false, error: '项目不存在' },
        { status: 404 }
      );
    }

    const scenes = getFirstChapterScenes(project);
    const scene = scenes.find((s) => s.id === sceneId);

    if (!scene) {
      return NextResponse.json(
        { success: false, error: '分镜不存在' },
        { status: 404 }
      );
    }

    const taskId = (scene.assets as SceneAssetsWithTask | undefined)?.videoTaskId;
    if (!taskId) {
      return NextResponse.json(
        { success: false, error: '该分镜未提交视频生成任务' },
        { status: 400 }
      );
    }

    // 查询任务状态
    const result = await getVideoTaskStatus(taskId);

    if (!result.success) {
      return NextResponse.json(
        { success: false, error: result.error },
        { status: 500 }
      );
    }

    const { status, videoUrl } = result.data!;

    // 火山引擎返回 succeeded 表示完成，需要映射到我们的状态
    const isCompleted = status === 'completed' || status === 'succeeded';
    
    if (isCompleted) {
      // 如果已完成，下载视频到本地并更新数据库
      if (videoUrl) {
        const sceneIndex = scenes.findIndex((s) => s.id === sceneId);
        if (sceneIndex !== -1) {
          try {
            console.log('[video-status] 正在下载视频到本地:', videoUrl);

            // 下载视频
            const response = await axios.get(videoUrl, {
              responseType: 'arraybuffer',
              timeout: 60000,
            });

            const videoBuffer = Buffer.from(response.data);

            // 保存到本地存储
            const filename = `scene_${sceneIndex}_video_${Date.now()}.mp4`;
            const saveResult = await saveVideo(projectId, filename, videoBuffer);

            if (saveResult.success && saveResult.url) {
              console.log('[video-status] 视频已保存到本地:', saveResult.url);
              (scenes[sceneIndex].assets as SceneAssetsWithTask).videoUrl = saveResult.url;
              (scenes[sceneIndex].assets as SceneAssetsWithTask).videoPath = saveResult.path;
              (scenes[sceneIndex].assets as SceneAssetsWithTask).videoStatus = 'completed';
              (scenes[sceneIndex].assets as SceneAssetsWithTask).videoTaskId = undefined; // 清除 taskId
              await project.save();
            } else {
              console.error('[video-status] 视频保存失败:', saveResult.error);
              // 保存失败但仍然返回远程 URL
              (scenes[sceneIndex].assets as SceneAssetsWithTask).videoUrl = videoUrl;
              (scenes[sceneIndex].assets as SceneAssetsWithTask).videoStatus = 'completed';
              (scenes[sceneIndex].assets as SceneAssetsWithTask).videoTaskId = undefined;
              await project.save();
            }
          } catch (error) {
            console.error('[video-status] 下载视频失败:', error);
            // 下载失败但仍然返回远程 URL
            (scenes[sceneIndex].assets as SceneAssetsWithTask).videoUrl = videoUrl;
            (scenes[sceneIndex].assets as SceneAssetsWithTask).videoStatus = 'completed';
            (scenes[sceneIndex].assets as SceneAssetsWithTask).videoTaskId = undefined;
            await project.save();
          }
        }
      }
    } else if (status === 'failed') {
      const sceneIndex = scenes.findIndex((s) => s.id === sceneId);
      if (sceneIndex !== -1) {
        (scenes[sceneIndex].assets as SceneAssetsWithTask).videoStatus = 'failed';
        await project.save();
      }
    }

    return NextResponse.json({
      success: true,
      data: {
        taskId,
        status: isCompleted ? 'completed' : status === 'failed' ? 'failed' : 'running',
        videoUrl: isCompleted ? videoUrl : undefined,
      },
    });
  } catch (error) {
    console.error('[video-status] error:', error);
    const message = error instanceof Error ? error.message : '查询任务状态失败';
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}

/**
 * 等待视频生成完成（阻塞模式，用于后台任务）
 * 
 * 请求参数：
 * - projectId: 项目 ID
 * - timeout: 超时时间（秒），默认 600
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await connectDB();
    const { id: sceneId } = await params;
    const body = await request.json();
    const projectId = body?.projectId;

    if (!projectId) {
      return NextResponse.json(
        { success: false, error: '缺少 projectId 参数' },
        { status: 400 }
      );
    }

    const project = await projectRepository.findById(projectId);
    if (!project) {
      return NextResponse.json(
        { success: false, error: '项目不存在' },
        { status: 404 }
      );
    }

    const scenes = getFirstChapterScenes(project);
    const scene = scenes.find((s) => s.id === sceneId);

    if (!scene) {
      return NextResponse.json(
        { success: false, error: '分镜不存在' },
        { status: 404 }
      );
    }

    const taskId = (scene.assets as SceneAssetsWithTask | undefined)?.videoTaskId;
    if (!taskId) {
      return NextResponse.json(
        { success: false, error: '该分镜未提交视频生成任务' },
        { status: 400 }
      );
    }

    // 等待完成
    const result = await waitForVideoCompletion(taskId, {
      maxAttempts: 120,
      interval: 5000,
    });

    if (!result.success) {
      return NextResponse.json(
        { success: false, error: result.error },
        { status: 500 }
      );
    }

    const { videoUrl } = result.data!;
    if (videoUrl) {
      const sceneIndex = scenes.findIndex((s) => s.id === sceneId);
      if (sceneIndex !== -1) {
        (scenes[sceneIndex].assets as SceneAssetsWithTask).videoUrl = videoUrl;
        (scenes[sceneIndex].assets as SceneAssetsWithTask).videoStatus = 'completed';
        (scenes[sceneIndex].assets as SceneAssetsWithTask).videoTaskId = undefined;
        await project.save();
      }
    }

    return NextResponse.json({
      success: true,
      data: {
        videoUrl,
      },
    });
  } catch (error) {
    console.error('[video-status:POST] error:', error);
    const message = error instanceof Error ? error.message : '等待视频生成失败';
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}
