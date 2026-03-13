import { volcengineClient } from './client';
import type { ApiResponse } from './client';

export interface ImageGenerationParams {
  prompt: string;
  negativePrompt?: string;
  size?: '1K' | '2K' | '4K';
  width?: number;
  height?: number;
  responseFormat?: 'url' | 'b64_json';
  watermark?: boolean;
  seed?: number;
  referenceImages?: string[];
  referenceImagePath?: string;
  referenceType?: 'character' | 'style' | 'composition';
}

export interface ImageGenerationResult {
  url: string;
  seed: number;
  b64_json?: string;
}

/**
 * 从 URL 下载图片并转换为 base64
 */
async function downloadImageToBase64(url: string): Promise<string> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`下载图片失败：${response.status} ${response.statusText}`);
  }
  const arrayBuffer = await response.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);
  return buffer.toString('base64');
}

/**
 * 检查 URL 是否是本地地址
 */
function isLocalhostUrl(url: string): boolean {
  return url.startsWith('http://localhost') ||
         url.startsWith('http://127.0.0.1') ||
         url.startsWith('http://[::1]');
}

/**
 * 获取图像生成模型（从环境变量或默认值）
 * 默认值：doubao-seedream-4-0-250828
 */
function getImageModel(): string {
  return process.env.VOLCENGINE_IMAGE_MODEL || 'doubao-seedream-4-0-250828';
}

export async function generateImage(
  params: ImageGenerationParams
): Promise<ApiResponse<ImageGenerationResult & { imageData?: string }>> {
  try {
    const model = getImageModel();
    const isImageToImage = (params.referenceImages && params.referenceImages.length > 0)
      || params.referenceImagePath;

    // 从环境变量获取画面比例，默认为 16:9 横屏
    const aspectRatio = process.env.IMAGE_GENERATION_ASPECT_RATIO || '16:9';

    // 始终请求 b64_json 格式，以便获取实际的图像数据
    // 豆包 API 的 size 参数使用预设值：1K, 2K, 4K
    // 1K=1024x1024, 2K 会根据内容自动决定比例
    const payload: Record<string, unknown> = {
      model,
      prompt: params.prompt,
      negative_prompt: params.negativePrompt,
      // 使用 2K 分辨率
      size: params.size || '2K',
      aspect_ratio: aspectRatio,  // 从环境变量读取
      response_format: 'b64_json',
      watermark: false,
      seed: params.seed,
    };

    if (isImageToImage) {
      const mergedRefImages = [
        ...(params.referenceImages || []),
        ...(params.referenceImagePath ? [params.referenceImagePath] : []),
      ];

      if (mergedRefImages.length > 0) {
        // 处理参考图片：将 localhost URL 转换为 base64，其他 URL 保持不变
        const formattedImages = await Promise.all(mergedRefImages.map(async (img) => {
          if (typeof img === 'string' && !img.startsWith('http')) {
            // base64 字符串，添加 data URI 前缀
            return `data:image/jpeg;base64,${img}`;
          } else if (isLocalhostUrl(img)) {
            // localhost URL，需要转换为 base64
            try {
              const base64Data = await downloadImageToBase64(img);
              return `data:image/png;base64,${base64Data}`;
            } catch (error) {
              console.error('[generateImage] 转换本地图片失败:', error);
              throw new Error(`无法读取参考图片：${img}`);
            }
          }
          // 外部 URL 直接返回（API 会自行下载）
          return img;
        }));

        payload.image = formattedImages;
        payload.reference_type = params.referenceType || 'character';
      }
    }

    const response = await volcengineClient.post('/images/generations', payload);
    const responseData = response.data as { data?: Array<{ url?: string; seed?: number; b64_json?: string }> };

    if (responseData.data && responseData.data.length > 0) {
      const result = responseData.data[0];

      // 优先使用 b64_json，如果没有则从 URL 下载
      let imageData = result.b64_json;
      if (!imageData && result.url) {
        try {
          imageData = await downloadImageToBase64(result.url);
        } catch (downloadError) {
          console.error('从 URL 下载图片失败:', downloadError);
          return {
            success: false,
            error: '无法获取图像数据',
          };
        }
      }

      if (!imageData) {
        return {
          success: false,
          error: '未返回图像数据',
        };
      }

      return {
        success: true,
        data: {
          url: result.url!,
          seed: result.seed!,
          imageData,
        },
      };
    }

    return { success: false, error: '未返回图像数据' };
  } catch (error) {
    return {
      success: false,
      error: (error as Error)?.message || '图像生成失败',
    };
  }
}
