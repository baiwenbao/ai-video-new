import { volcengineClient } from './client';
import type { ApiResponse } from './client';
import axios from 'axios';

export interface VideoGenerationParams {
  imageUrl: string;
  prompt?: string;
  duration?: number; // 1-30 秒
  resolution?: '480p' | '720p';
  aspectRatio?: '16:9' | '9:16' | '1:1';
  // v7.2.0 新增：是否固定镜头（对话分镜使用）
  cameraFixed?: boolean;
}

/**
 * 视频生成提示词构建说明
 * 
 * 提示词格式：{prompt} --resolution {resolution} --duration {duration} --camerafixed {camerafixed} --watermark {watermark}
 * 
 * 提示词技巧：
 * - 描述具体的运动方向和速度（如"镜头缓缓推进"、"缓慢向左平移"）
 * - 指定主体动作（如"角色转身"、"树叶飘动"）
 * - 添加光影效果（如"光线渐变"、"阴影移动"）
 * - 避免过于复杂的运动描述
 * - 保持提示词简洁，50-100 字为佳
 * 
 * 示例：
 * - "镜头缓缓推进，聚焦角色面部，背景虚化"
 * - "缓慢向左平移，展现广阔的场景，树叶随风飘动"
 * - "镜头从下往上缓慢移动，展现宏伟的建筑"
 */

export interface VideoGenerationResult {
  taskId: string;
  status: 'pending' | 'processing' | 'completed' | 'failed' | 'succeeded';
  videoUrl?: string;
}

/**
 * 获取视频生成模型（从环境变量或默认值）
 * 默认值：doubao-seedance-1-0-pro-fast-251015
 */
function getVideoModel(): string {
  return process.env.VOLCENGINE_VIDEO_MODEL!;
}

/**
 * 构建视频生成提示词
 * 
 * 对于对话分镜，在提示词开头添加强调静态镜头的描述
 * 格式：{prompt} --resolution {resolution} --duration {duration} --aspect_ratio {aspect_ratio}
 *
 * 画面比例从环境变量 VIDEO_ASPECT_RATIO 读取，默认为 16:9 横屏
 */
function buildVideoPrompt(
  prompt: string,
  resolution: string,
  duration: number,
  cameraFixed: boolean = false,
  watermark: boolean = false  // 不加水印
): string {
  // 从环境变量读取画面比例，默认为 16:9 横屏
  const aspectRatio = process.env.VIDEO_ASPECT_RATIO || '16:9';
  const aspectRatioParam = `--aspect_ratio ${aspectRatio}`;
  
  // v7.2.0: 对话分镜添加更强的静态镜头提示
  let finalPrompt = prompt;
  if (cameraFixed) {
    // 在提示词开头添加强调静态的描述
    finalPrompt = `[静态镜头，无镜头移动，无推拉摇移，固定机位，聚焦面部表情和口型] ${prompt}`;
  }
  
  return `${finalPrompt} --resolution ${resolution} --duration ${duration} --watermark ${watermark} ${aspectRatioParam}`.trim();
}

/**
 * 检查 URL 是否为本地 URL
 */
function isLocalUrl(url: string): boolean {
  return url.startsWith('http://localhost') ||
         url.startsWith('http://127.0.0.1') ||
         url.startsWith('/storage/') ||
         url.startsWith('/api/');
}

/**
 * 将本地 URL 转换为 base64 data URI
 */
async function imageUrlToBase64(url: string): Promise<string> {
  try {
    // 如果是完整 URL，使用 axios 获取
    if (url.startsWith('http://') || url.startsWith('https://')) {
      const response = await axios.get(url, {
        responseType: 'arraybuffer',
        timeout: 10000,
      });
      const base64 = Buffer.from(response.data).toString('base64');
      const contentType = response.headers['content-type'] || 'image/png';
      return `data:${contentType};base64,${base64}`;
    }

    // 如果是相对路径，尝试从文件系统读取
    if (url.startsWith('/storage/')) {
      const fs = await import('fs/promises');
      const path = await import('path');
      const storagePath = process.env.STORAGE_PATH || './storage';
      const filePath = path.join(process.cwd(), storagePath, url.replace('/storage/', ''));
      const fileData = await fs.readFile(filePath);
      const base64 = fileData.toString('base64');
      const ext = path.extname(filePath);
      const contentType = `image/${ext.replace('.', '')}`;
      return `data:${contentType};base64,${base64}`;
    }

    return url; // 假设已经是 base64 或可公开访问的 URL
  } catch (error) {
    console.error('[imageUrlToBase64] 转换失败:', error);
    throw new Error(`图片 URL 转换失败：${error instanceof Error ? error.message : '未知错误'}`);
  }
}

export async function submitVideoGeneration(
  params: VideoGenerationParams
): Promise<ApiResponse<VideoGenerationResult>> {
  try {
    const model = getVideoModel();
    const resolution = params.resolution || '480p';
    
    // duration 是必需参数，不能从环境变量读取默认值
    // 视频时长应该根据 TTS 音频时长动态计算
    if (!params.duration || params.duration <= 0) {
      return {
        success: false,
        error: '视频时长参数缺失或无效。视频时长应根据 TTS 音频时长动态计算，不能直接使用默认值。',
      };
    }
    
    const duration = params.duration;
    
    // v7.2.0: 对话分镜使用固定镜头
    const cameraFixed = params.cameraFixed ?? false;

    // 构建提示词
    const videoPrompt = buildVideoPrompt(
      params.prompt || '',
      resolution,
      duration,
      cameraFixed
    );

    console.log('[submitVideoGeneration] 请求参数:', { model, ...params, videoPrompt });

    // 检查是否为本地 URL，如果是则转换为 base64 data URI
    let imageUrl: string;

    if (isLocalUrl(params.imageUrl)) {
      console.log('[submitVideoGeneration] 检测到本地 URL，正在转换为 base64...');
      imageUrl = await imageUrlToBase64(params.imageUrl);
    } else {
      imageUrl = params.imageUrl;
    }

    // 使用正确的 API 端点和请求格式
    // image_url 字段支持传入 base64 data URI
    const response = await volcengineClient.post('/contents/generations/tasks', {
      model,
      content: [
        {
          type: 'text',
          text: videoPrompt,
        },
        {
          type: 'image_url',
          image_url: {
            url: imageUrl,
          },
        },
      ],
    });

    console.log('[submitVideoGeneration] 响应:', response.data);

    const responseData = response.data as {
      id?: string;
      status?: 'pending' | 'processing' | 'completed' | 'failed';
      error?: { message?: string };
    };

    if (responseData.error) {
      return {
        success: false,
        error: `API 错误：${responseData.error.message || '未知错误'}`,
      };
    }

    return {
      success: true,
      data: {
        taskId: responseData.id!,
        status: responseData.status || 'pending',
      },
    };
  } catch (error) {
    console.error('[submitVideoGeneration] 错误:', error);

    let errorMessage = '视频生成任务提交失败';
    if (axios.isAxiosError(error)) {
      if (error.response?.status === 404) {
        errorMessage = '视频生成 API 端点不存在或模型未授权 (404)。请检查：1) API 密钥是否有视频生成服务权限 2) 模型名称是否正确';
      } else if (error.response?.status === 401) {
        errorMessage = 'API 密钥无效或已过期 (401)';
      } else if (error.response?.status === 403) {
        errorMessage = '无权限访问该服务 (403)';
      } else if (error.response?.data?.error) {
        errorMessage = `API 错误：${JSON.stringify(error.response.data.error)}`;
      } else {
        errorMessage = `HTTP ${error.response?.status || '未知'}: ${error.message}`;
      }
    } else if (error instanceof Error) {
      errorMessage = error.message;
    }

    return {
      success: false,
      error: errorMessage,
    };
  }
}

export async function getVideoTaskStatus(
  taskId: string
): Promise<ApiResponse<VideoGenerationResult>> {
  try {
    // 使用正确的 API 端点
    const response = await volcengineClient.get(`/contents/generations/tasks/${taskId}`);
    const responseData = response.data as {
      id?: string;
      status?: 'pending' | 'processing' | 'completed' | 'failed' | 'succeeded';
      content?: {
        video_url?: string;
      };
      error?: { message?: string };
    };

    if (responseData.error) {
      return {
        success: false,
        error: `API 错误：${responseData.error.message || '未知错误'}`,
      };
    }

    // 视频 URL 在 content.video_url 中
    const videoUrl = responseData.content?.video_url;

    return {
      success: true,
      data: {
        taskId: responseData.id!,
        status: responseData.status!,
        videoUrl,
      },
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : '查询任务状态失败',
    };
  }
}

export async function waitForVideoCompletion(
  taskId: string,
  options: { maxAttempts?: number; interval?: number; onProgress?: (status: string) => void } = {}
): Promise<ApiResponse<VideoGenerationResult>> {
  const { maxAttempts = 120, interval = 5000, onProgress } = options;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const result = await getVideoTaskStatus(taskId);

    if (!result.success) return result;

    const { status, videoUrl } = result.data!;
    onProgress?.(status);

    console.log(`[waitForVideoCompletion] 任务状态：${status}, 尝试次数：${attempt + 1}/${maxAttempts}`);

    // 火山引擎返回 succeeded 表示完成
    if (status === 'completed' || status === 'succeeded') {
      return { success: true, data: { taskId, status, videoUrl } };
    }

    if (status === 'failed') {
      return { success: false, error: '视频生成失败' };
    }

    // 每 30 秒打印一次进度
    if (attempt % 6 === 0) {
      console.log(`[waitForVideoCompletion] 任务仍在处理中... ${status}`);
    }

    await new Promise(resolve => setTimeout(resolve, interval));
  }

  return { success: false, error: '视频生成超时（超过 10 分钟）' };
}
