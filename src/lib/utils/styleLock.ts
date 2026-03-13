/**
 * 风格锁定机制
 *
 * 使用首帧风格作为后续场景的参考，确保场景间风格一致性
 */

/**
 * 风格锁定数据
 */
export interface StyleLockData {
  firstFrameStyle: string;  // 首帧风格特征
  colorPalette: string[];   // 主色调
  referenceImage: string;   // 首帧图片（base64 或 URL）
  styleKeywords: string[];  // 风格关键词
  artStyle: string;         // 艺术风格（如"韩漫厚涂风"）
}

/**
 * 从图片提取风格特征
 *
 * @param imageData 图片 Buffer
 * @param artStyle 艺术风格
 * @returns 风格锁定数据
 */
export async function extractStyleFromImage(
  imageData: Buffer,
  artStyle: string
): Promise<StyleLockData> {
  // 1. 提取主色调
  const colorPalette = await extractDominantColors(imageData);

  // 2. 提取风格关键词
  const styleKeywords = analyzeImageStyle(imageData, artStyle);

  // 3. 转换为 base64（用于后续参考）
  const referenceImage = `data:image/png;base64,${imageData.toString('base64')}`;

  // 4. 构建风格描述
  const firstFrameStyle = buildStyleDescription(styleKeywords, colorPalette, artStyle);

  return {
    firstFrameStyle,
    colorPalette,
    referenceImage,
    styleKeywords,
    artStyle,
  };
}

/**
 * 从图片提取主色调
 *
 * @param imageData 图片 Buffer
 * @returns 主色调数组（HEX 格式）
 */
async function extractDominantColors(imageData: Buffer): Promise<string[]> {
  // 简化实现：使用 sharp 提取主要颜色
  // 生产环境应使用更精确的颜色提取算法

  try {
    const { data, info } = await sharp(imageData)
      .raw()
      .toBuffer({ resolveWithObject: true });

    // 简化：取图片中心区域的颜色
    const centerX = Math.floor(info.width! / 2);
    const centerY = Math.floor(info.height! / 2);
    const idx = (centerY * info.width! + centerX) * 4;

    const r = data[idx];
    const g = data[idx + 1];
    const b = data[idx + 2];

    // 转换为 HEX
    const dominantColor = rgbToHex(r, g, b);

    // 返回主色调（简化为单色，实际应提取 3-5 色）
    return [dominantColor];
  } catch (error) {
    console.error('[extractDominantColors] 失败:', error);
    return ['#808080'];  // 默认灰色
  }
}

/**
 * 分析图片风格
 *
 * @param _imageData 图片 Buffer（当前未使用，保留用于后续扩展）
 * @param artStyle 艺术风格
 * @returns 风格关键词数组
 */
function analyzeImageStyle(_imageData: Buffer, artStyle: string): string[] {
  // 基于艺术风格生成风格关键词
  const styleKeywordMap: Record<string, string[]> = {
    '韩漫厚涂风': ['厚涂', '立体感', '光影丰富', '质感细腻', '韩系风格'],
    '日系赛璐璐': ['赛璐璐', '平涂', '线条清晰', '色彩明快', '日系动漫'],
    '国漫玄幻风': ['国风', '玄幻', '华丽', '特效丰富', '中国风'],
    '都市现代风': ['现代', '都市', '写实', '简洁', '时尚'],
    '古风仙侠风': ['古风', '仙侠', '传统', '水墨感', '中国风'],
    '悬疑惊悚风': ['阴暗', '悬疑', '惊悚', '冷色调', '压抑'],
    '恋爱甜宠风': ['甜美', '浪漫', '暖色调', '柔和', '少女感'],
    '复仇爽文风': ['强烈对比', '戏剧性', '暗色调', '张力', '冲击感'],
  };

  return styleKeywordMap[artStyle] || ['动漫风格', '高质量'];
}

/**
 * 构建风格描述
 *
 * @param styleKeywords 风格关键词
 * @param colorPalette 主色调
 * @param artStyle 艺术风格
 * @returns 风格描述字符串
 */
function buildStyleDescription(
  styleKeywords: string[],
  colorPalette: string[],
  artStyle: string
): string {
  const components = [
    artStyle,
    ...styleKeywords,
  ];

  if (colorPalette.length > 0) {
    components.push(`主色调：${colorPalette.join(', ')}`);
  }

  return components.join(', ');
}

/**
 * 在后续场景中使用风格锁定
 *
 * @param originalPrompt 原始提示词
 * @param styleLock 风格锁定数据
 * @returns 应用风格锁定后的提示词
 */
export function applyStyleLock(
  originalPrompt: string,
  styleLock: StyleLockData
): string {
  // 添加风格关键词
  const stylePart = styleLock.styleKeywords.join(', ');

  // 添加色彩风格
  const colorPart = styleLock.colorPalette.length > 0
    ? `色彩风格：${styleLock.colorPalette.join(', ')}`
    : '';

  // 组合
  const components = [
    originalPrompt,
    stylePart,
    colorPart,
    `保持${styleLock.artStyle}风格一致性`,
  ].filter(Boolean);

  return components.join(', ');
}

/**
 * 风格锁定管理器
 *
 * 用于管理整个章节的风格锁定状态
 */
export class StyleLockManager {
  private styleLock?: StyleLockData;
  private readonly artStyle: string;

  constructor(artStyle: string) {
    this.artStyle = artStyle;
  }

  /**
   * 设置首帧风格锁定
   *
   * @param imageData 首帧图片 Buffer
   */
  async setFirstFrame(imageData: Buffer): Promise<void> {
    this.styleLock = await extractStyleFromImage(imageData, this.artStyle);
  }

  /**
   * 获取当前风格锁定数据
   *
   * @returns 风格锁定数据
   */
  getStyleLock(): StyleLockData | undefined {
    return this.styleLock;
  }

  /**
   * 为场景应用风格锁定
   *
   * @param originalPrompt 原始提示词
   * @returns 应用风格锁定后的提示词
   */
  applyToScene(originalPrompt: string): string {
    if (!this.styleLock) {
      return originalPrompt;
    }
    return applyStyleLock(originalPrompt, this.styleLock);
  }

  /**
   * 检查是否已设置风格锁定
   *
   * @returns 是否已设置
   */
  isLocked(): boolean {
    return !!this.styleLock;
  }

  /**
   * 重置风格锁定
   */
  reset(): void {
    this.styleLock = undefined;
  }
}

/**
 * RGB 转 HEX
 *
 * @param r 红色通道 (0-255)
 * @param g 绿色通道 (0-255)
 * @param b 蓝色通道 (0-255)
 * @returns HEX 颜色字符串
 */
function rgbToHex(r: number, g: number, b: number): string {
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1).toUpperCase()}`;
}

// 延迟导入 sharp（避免循环依赖）
import sharp from 'sharp';
