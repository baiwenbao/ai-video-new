import { writeFile, mkdir, access, readFile, unlink, rm } from 'fs/promises';
import path from 'path';
import { randomUUID } from 'crypto';

export const STORAGE_BASE = process.env.STORAGE_PATH || './storage';

export type StorageType = 'local' | 's3' | 'oss';

export interface StorageConfig {
  type: StorageType;
  basePath?: string;
  publicUrl?: string;
  s3?: {
    bucket: string;
    region: string;
    accessKeyId: string;
    secretAccessKey: string;
  };
  oss?: {
    bucket: string;
    endpoint: string;
    accessKeyId: string;
    accessKeySecret: string;
  };
}

export interface StorageResult {
  success: boolean;
  path?: string;
  url?: string;
  error?: Error;
}

let currentConfig: StorageConfig = {
  type: 'local',
  basePath: STORAGE_BASE,
  publicUrl: process.env.PUBLIC_URL || 'http://localhost:3000',
};

export function initStorage(config: StorageConfig): void {
  currentConfig = config;
}

export async function ensureDir(dirPath: string): Promise<void> {
  try {
    await access(dirPath);
  } catch {
    await mkdir(dirPath, { recursive: true });
  }
}

export function getProjectPath(projectId: string): string {
  return path.join(currentConfig.basePath || STORAGE_BASE, 'projects', projectId);
}

export function getAudioPath(projectId: string, filename: string): string {
  return path.join(currentConfig.basePath || STORAGE_BASE, 'audio', projectId, filename);
}

export function getImagePath(projectId: string, filename: string): string {
  return path.join(currentConfig.basePath || STORAGE_BASE, 'images', projectId, filename);
}

export function getVideoPath(projectId: string, filename: string): string {
  return path.join(currentConfig.basePath || STORAGE_BASE, 'videos', projectId, filename);
}

function generateUniqueFilename(originalName: string): string {
  const ext = path.extname(originalName);
  const base = path.basename(originalName, ext);
  return `${base}_${randomUUID().slice(0, 8)}${ext}`;
}

function getPublicUrl(relativePath: string): string {
  const normalizedPath = relativePath.replace(/\\/g, '/');
  // 确保路径以 / 开头
  const pathWithSlash = normalizedPath.startsWith('/') ? normalizedPath : '/' + normalizedPath;
  
  if (currentConfig.publicUrl) {
    return `${currentConfig.publicUrl}/storage${pathWithSlash}`;
  }
  return `/storage${pathWithSlash}`;
}

export async function saveAudio(
  projectId: string,
  filename: string,
  data: Buffer
): Promise<StorageResult> {
  const uniqueName = generateUniqueFilename(filename);
  const dir = path.join(currentConfig.basePath || STORAGE_BASE, 'audio', projectId);
  const filePath = path.join(dir, uniqueName);

  try {
    await ensureDir(dir);
    await writeFile(filePath, data);

    // 确保相对路径以 / 开头
    const relativePath = path.relative(currentConfig.basePath || STORAGE_BASE, filePath);
    const normalizedPath = relativePath.startsWith('/') ? relativePath : '/' + relativePath;

    return {
      success: true,
      path: filePath,
      url: getPublicUrl(normalizedPath),
    };
  } catch (error) {
    return { success: false, error: error as Error };
  }
}

export async function saveImage(
  projectId: string,
  filename: string,
  data: Buffer
): Promise<StorageResult> {
  const uniqueName = generateUniqueFilename(filename);
  const dir = path.join(currentConfig.basePath || STORAGE_BASE, 'images', projectId);
  const filePath = path.join(dir, uniqueName);

  try {
    await ensureDir(dir);
    await writeFile(filePath, data);

    // 确保相对路径以 / 开头
    const relativePath = path.relative(currentConfig.basePath || STORAGE_BASE, filePath);
    const normalizedPath = relativePath.startsWith('/') ? relativePath : '/' + relativePath;

    return {
      success: true,
      path: filePath,
      url: getPublicUrl(normalizedPath),
    };
  } catch (error) {
    return { success: false, error: error as Error };
  }
}

export async function saveVideo(
  projectId: string,
  filename: string,
  data: Buffer
): Promise<StorageResult> {
  const uniqueName = generateUniqueFilename(filename);
  const dir = path.join(currentConfig.basePath || STORAGE_BASE, 'videos', projectId);
  const filePath = path.join(dir, uniqueName);

  try {
    await ensureDir(dir);
    await writeFile(filePath, data);

    // 确保相对路径以 / 开头
    const relativePath = path.relative(currentConfig.basePath || STORAGE_BASE, filePath);
    const normalizedPath = relativePath.startsWith('/') ? relativePath : '/' + relativePath;

    return {
      success: true,
      path: filePath,
      url: getPublicUrl(normalizedPath),
    };
  } catch (error) {
    return { success: false, error: error as Error };
  }
}

export async function saveProjectFile(
  projectId: string,
  filename: string,
  data: Buffer,
  subfolder: string = 'files'
): Promise<StorageResult> {
  const uniqueName = generateUniqueFilename(filename);
  const dir = path.join(currentConfig.basePath || STORAGE_BASE, subfolder, projectId);
  const filePath = path.join(dir, uniqueName);

  try {
    await ensureDir(dir);
    await writeFile(filePath, data);

    // 确保相对路径以 / 开头
    const relativePath = path.relative(currentConfig.basePath || STORAGE_BASE, filePath);
    const normalizedPath = relativePath.startsWith('/') ? relativePath : '/' + relativePath;

    return {
      success: true,
      path: filePath,
      url: getPublicUrl(normalizedPath),
    };
  } catch (error) {
    return { success: false, error: error as Error };
  }
}

export async function readFileContent(filePath: string): Promise<Buffer | null> {
  try {
    return await readFile(filePath);
  } catch {
    return null;
  }
}

export async function deleteFile(filePath: string): Promise<boolean> {
  try {
    await unlink(filePath);
    return true;
  } catch {
    return false;
  }
}

export async function deleteProject(projectId: string): Promise<boolean> {
  const projectDir = getProjectPath(projectId);
  try {
    await rm(projectDir, { recursive: true, force: true });
    return true;
  } catch {
    return false;
  }
}

export function getFileUrl(relativePath: string): string {
  return getPublicUrl(relativePath);
}

export function getRelativePath(fullPath: string): string {
  const relative = path.relative(currentConfig.basePath || STORAGE_BASE, fullPath);
  // 确保路径以 / 开头
  return relative.startsWith('/') ? relative : '/' + relative;
}

/**
 * 从远程 URL 下载视频并保存到本地存储
 * @param projectId 项目 ID
 * @param remoteUrl 远程视频 URL
 * @param filename 文件名（包含扩展名）
 * @returns 保存结果（包含本地路径和 URL）
 */
export async function downloadAndSaveVideo(
  projectId: string,
  remoteUrl: string,
  filename: string
): Promise<{ path?: string; url?: string; success: boolean }> {
  const axios = await import('axios');

  try {
    console.log(`[downloadAndSaveVideo] 正在下载视频到本地：${remoteUrl}`);
    const videoResponse = await axios.default.get(remoteUrl, {
      responseType: 'arraybuffer',
      timeout: 60000,
    });
    const videoBuffer = Buffer.from(videoResponse.data);

    const saveResult = await saveVideo(projectId, filename, videoBuffer);

    if (saveResult.success && saveResult.path && saveResult.url) {
      console.log(`[downloadAndSaveVideo] 视频已保存到本地：${saveResult.path}`);
      return { path: saveResult.path, url: saveResult.url, success: true };
    } else {
      console.warn(`[downloadAndSaveVideo] 视频保存失败，使用远程 URL 作为回退`);
      return { success: false };
    }
  } catch (downloadError) {
    console.error(`[downloadAndSaveVideo] 视频下载失败:`, downloadError);
    return { success: false };
  }
}
