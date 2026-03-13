import { writeFile, mkdir, access } from 'fs/promises';
import path from 'path';

const STORAGE_BASE = process.env.STORAGE_PATH || './storage';

export async function ensureDir(dirPath: string): Promise<void> {
  try {
    await access(dirPath);
  } catch {
    await mkdir(dirPath, { recursive: true });
  }
}

export function getProjectPath(projectId: string): string {
  return path.join(STORAGE_BASE, 'projects', projectId);
}

export function getAudioPath(projectId: string, filename: string): string {
  return path.join(STORAGE_BASE, 'audio', projectId, filename);
}

export function getImagePath(projectId: string, filename: string): string {
  return path.join(STORAGE_BASE, 'images', projectId, filename);
}

export function getVideoPath(projectId: string, filename: string): string {
  return path.join(STORAGE_BASE, 'videos', projectId, filename);
}

export async function saveAudio(
  projectId: string,
  filename: string,
  data: Buffer
): Promise<string> {
  const dir = path.join(STORAGE_BASE, 'audio', projectId);
  await ensureDir(dir);
  const filePath = path.join(dir, filename);
  await writeFile(filePath, data);
  return filePath;
}

export async function saveImage(
  projectId: string,
  filename: string,
  data: Buffer
): Promise<string> {
  const dir = path.join(STORAGE_BASE, 'images', projectId);
  await ensureDir(dir);
  const filePath = path.join(dir, filename);
  await writeFile(filePath, data);
  return filePath;
}

export async function saveVideo(
  projectId: string,
  filename: string,
  data: Buffer
): Promise<string> {
  const dir = path.join(STORAGE_BASE, 'videos', projectId);
  await ensureDir(dir);
  const filePath = path.join(dir, filename);
  await writeFile(filePath, data);
  return filePath;
}

export function getFileUrl(filePath: string): string {
  return filePath.replace(STORAGE_BASE, '/storage');
}
