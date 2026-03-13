import path from 'path';
import fs from 'fs/promises';

/**
 * 将本地存储的图片 URL 转换为 base64 编码，用于发送给外部 API（如火山引擎）
 */
export async function imageUrlToBase64(imageUrl: string): Promise<string> {
  let relativePath = imageUrl;

  if (relativePath.startsWith('http://localhost:3000/')) {
    relativePath = relativePath.substring(22);
  } else if (relativePath.startsWith('http://localhost:3000')) {
    relativePath = relativePath.substring(21);
  } else if (relativePath.startsWith('/')) {
    relativePath = relativePath.substring(1);
  }

  const fullPath = path.join(process.cwd(), 'public', relativePath);
  const buffer = await fs.readFile(fullPath);

  return buffer.toString('base64');
}

export async function imageUrlsToBase64(imageUrls: string[]): Promise<string[]> {
  return Promise.all(imageUrls.map(url => imageUrlToBase64(url)));
}
