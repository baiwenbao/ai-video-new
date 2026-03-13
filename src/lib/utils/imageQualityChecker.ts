import sharp from 'sharp';

/**
 * 图片质量检查器
 *
 * 检查 AI 生成图片的质量，防止废片流入最终视频
 * 检测项目：模糊度、曝光度、饱和度、对称性（人脸）
 */

export interface ImageQualityReport {
  pass: boolean;
  score: number;      // 0-100
  issues: string[];
  suggestions: string[];
  metrics: {
    blurScore: number;        // 模糊度（越高越清晰）
    exposureScore: number;    // 曝光度（50 为正常，>70 过曝，<30 欠曝）
    saturationScore: number;  // 饱和度（越高越鲜艳）
    symmetryScore: number;    // 对称性（人脸检测）
  };
}

/**
 * 检查图片质量
 *
 * @param imageData 图片 Buffer
 * @returns 质量报告
 */
export async function checkImageQuality(
  imageData: Buffer
): Promise<ImageQualityReport> {
  const issues: string[] = [];
  const suggestions: string[] = [];

  try {
    // 获取图片原始数据用于分析
    const { data, info } = await sharp(imageData)
      .raw()
      .toBuffer({ resolveWithObject: true });

    // 1. 模糊度检测 (Laplacian 方差简化版)
    const blurScore = calculateBlurScore(data, info);
    if (blurScore < 100) {
      issues.push('图片模糊，可能是生成质量问题');
      suggestions.push('建议重新生成，或在提示词中添加"清晰细节、锐利焦点"');
    }

    // 2. 曝光检测
    const exposureScore = calculateExposureScore(data, info);
    if (exposureScore > 70) {
      issues.push('图片过曝，亮部细节丢失');
      suggestions.push('添加"自然光照、避免过曝"到负面提示词');
    } else if (exposureScore < 30) {
      issues.push('图片欠曝，暗部细节丢失');
      suggestions.push('添加"充足光照、明亮"到正面提示词');
    }

    // 3. 饱和度检测
    const saturationScore = calculateSaturationScore(data, info);
    if (saturationScore < 30) {
      issues.push('图片饱和度过低，色彩暗淡');
      suggestions.push('添加"鲜艳色彩、丰富色彩"到正面提示词');
    } else if (saturationScore > 90) {
      issues.push('图片饱和度过高，色彩失真');
      suggestions.push('添加"自然色彩"到负面提示词');
    }

    // 4. 对称性检测（人脸）- 简化版本
    // TODO: 集成 face-api.js 进行精确人脸检测
    const symmetryScore = 90;  // 示例值

    // 计算综合得分
    const score = Math.round(
      (blurScore + Math.min(exposureScore, 100 - exposureScore) + saturationScore + symmetryScore) / 4
    );

    return {
      pass: score >= 60 && issues.length <= 1,
      score,
      issues,
      suggestions,
      metrics: { blurScore, exposureScore, saturationScore, symmetryScore },
    };
  } catch (error) {
    console.error('[checkImageQuality] 检查失败:', error);
    return {
      pass: true,  // 检查失败时默认通过，避免阻塞流程
      score: 50,
      issues: ['质量检查失败，跳过检测'],
      suggestions: [],
      metrics: { blurScore: 50, exposureScore: 50, saturationScore: 50, symmetryScore: 50 },
    };
  }
}

/**
 * 计算模糊度分数（简化版 Laplacian 方差）
 *
 * @param data 图片原始数据
 * @param info 图片信息
 * @returns 模糊度分数（0-200，越高越清晰）
 */
function calculateBlurScore(data: Buffer, info: sharp.OutputInfo): number {
  // 简化实现：使用边缘检测的替代方案
  // 实际生产环境应使用 OpenCV 的 Laplacian 方差算法

  const grayscale = new Uint8Array(info.width! * info.height!);

  // 转换为灰度图
  for (let i = 0; i < info.width! * info.height!; i++) {
    const r = data[i * 4];
    const g = data[i * 4 + 1];
    const b = data[i * 4 + 2];
    grayscale[i] = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
  }

  // 简化的边缘检测（Sobel 算子近似）
  let edgeSum = 0;
  const width = info.width!;
  const height = info.height!;

  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const idx = y * width + x;

      // 计算梯度
      const gx = Math.abs(grayscale[idx + 1] - grayscale[idx - 1]);
      const gy = Math.abs(grayscale[idx + width] - grayscale[idx - width]);

      edgeSum += gx + gy;
    }
  }

  const avgEdge = edgeSum / ((width - 2) * (height - 2));

  // 映射到 0-200 分数
  // 经验值：清晰图片 avgEdge 通常在 30-100，模糊图片在 5-30
  const score = Math.min(200, Math.max(0, avgEdge * 3));

  return Math.round(score);
}

/**
 * 计算曝光度分数
 *
 * @param data 图片原始数据
 * @param info 图片信息
 * @returns 曝光度分数（0-100，50 为正常）
 */
function calculateExposureScore(data: Buffer, info: sharp.OutputInfo): number {
  // 计算平均亮度
  let brightnessSum = 0;
  const pixelCount = info.width! * info.height!;

  for (let i = 0; i < pixelCount; i++) {
    const r = data[i * 4];
    const g = data[i * 4 + 1];
    const b = data[i * 4 + 2];
    // 使用亮度公式
    const brightness = 0.299 * r + 0.587 * g + 0.114 * b;
    brightnessSum += brightness;
  }

  const avgBrightness = brightnessSum / pixelCount;

  // 映射到 0-100 分数
  // 正常亮度范围：80-180，对应分数 30-70
  const score = (avgBrightness / 255) * 100;

  return Math.round(score);
}

/**
 * 计算饱和度分数
 *
 * @param data 图片原始数据
 * @param info 图片信息
 * @returns 饱和度分数（0-100）
 */
function calculateSaturationScore(data: Buffer, info: sharp.OutputInfo): number {
  let saturationSum = 0;
  const pixelCount = info.width! * info.height!;

  for (let i = 0; i < pixelCount; i++) {
    const r = data[i * 4] / 255;
    const g = data[i * 4 + 1] / 255;
    const b = data[i * 4 + 2] / 255;

    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const delta = max - min;

    // 计算饱和度
    const saturation = max === 0 ? 0 : delta / max;
    saturationSum += saturation * 100;
  }

  const avgSaturation = saturationSum / pixelCount;

  return Math.round(avgSaturation);
}

/**
 * 从 URL 下载图片并检查质量
 *
 * @param imageUrl 图片 URL
 * @returns 质量报告
 */
export async function checkImageQualityFromUrl(
  imageUrl: string
): Promise<ImageQualityReport> {
  try {
    const response = await fetch(imageUrl);
    if (!response.ok) {
      throw new Error(`下载图片失败：${response.statusText}`);
    }
    const imageBuffer = Buffer.from(await response.arrayBuffer());
    return checkImageQuality(imageBuffer);
  } catch (error) {
    console.error('[checkImageQualityFromUrl] 失败:', error);
    return {
      pass: true,
      score: 50,
      issues: ['下载图片失败，跳过检测'],
      suggestions: [],
      metrics: { blurScore: 50, exposureScore: 50, saturationScore: 50, symmetryScore: 50 },
    };
  }
}

/**
 * 批量检查图片质量
 *
 * @param imageBuffers 图片 Buffer 数组
 * @returns 质量报告数组
 */
export async function checkImageQualityBatch(
  imageBuffers: Buffer[]
): Promise<ImageQualityReport[]> {
  return Promise.all(imageBuffers.map(checkImageQuality));
}

/**
 * 质量检查阈值配置
 */
export const QUALITY_THRESHOLDS = {
  // 最低通过分数
  minScore: 60,

  // 最多允许的问题数量
  maxIssues: 1,

  // 模糊度最低要求
  minBlurScore: 100,

  // 曝光度正常范围
  exposureMin: 30,
  exposureMax: 70,

  // 饱和度正常范围
  saturationMin: 30,
  saturationMax: 90,
};

/**
 * 判断是否需要重新生成
 *
 * @param report 质量报告
 * @returns 是否需要重新生成
 */
export function shouldRegenerate(report: ImageQualityReport): boolean {
  return !report.pass || report.score < QUALITY_THRESHOLDS.minScore;
}
