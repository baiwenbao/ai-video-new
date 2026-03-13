import { spawn, ChildProcess } from 'child_process';
import path from 'path';

export interface FFmpegExecOptions {
  /** 超时时间 (毫秒), 默认 5 分钟 */
  timeout?: number;
  /** 工作目录 */
  cwd?: string;
  /** 进度回调 */
  onProgress?: (progress: string) => void;
  /** 错误回调 */
  onError?: (error: string) => void;
}

export interface FFmpegResult {
  exitCode: number;
  stdout: string;
  stderr: string;
}

/**
 * 安全执行 FFmpeg 命令
 * 使用 spawn 替代 exec，避免命令注入风险
 */
export function execFFmpeg(
  args: string[],
  options: FFmpegExecOptions = {}
): Promise<FFmpegResult> {
  const { timeout = 5 * 60 * 1000, cwd, onProgress, onError } = options;

  return new Promise((resolve, reject) => {
    let stdout = '';
    let stderr = '';
    let timeoutId: NodeJS.Timeout | null = null;
    let process: ChildProcess | null = null;

    const cleanup = () => {
      if (timeoutId) {
        clearTimeout(timeoutId);
        timeoutId = null;
      }
    };

    const handleTimeout = () => {
      cleanup();
      if (process) {
        process.kill('SIGKILL');
      }
      reject(new Error(`FFmpeg 执行超时 (${timeout}ms)`));
    };

    try {
      process = spawn('ffmpeg', args, {
        cwd,
        stdio: ['ignore', 'pipe', 'pipe'],
      });

      timeoutId = setTimeout(handleTimeout, timeout);

      process.stdout?.on('data', (data: Buffer) => {
        const str = data.toString();
        stdout += str;
        onProgress?.(str);
      });

      process.stderr?.on('data', (data: Buffer) => {
        const str = data.toString();
        stderr += str;
        // FFmpeg 将进度信息输出到 stderr
        onProgress?.(str);
      });

      process.on('error', (err: Error) => {
        cleanup();
        onError?.(err.message);
        reject(new Error(`FFmpeg 进程错误: ${err.message}`));
      });

      process.on('close', (code: number) => {
        cleanup();
        if (code === 0) {
          resolve({ exitCode: code, stdout, stderr });
        } else {
          const error = new Error(`FFmpeg 退出码 ${code}: ${stderr.slice(-500)}`);
          onError?.(error.message);
          reject(error);
        }
      });
    } catch (err) {
      cleanup();
      reject(err instanceof Error ? err : new Error(String(err)));
    }
  });
}

/**
 * 安全执行 FFprobe 命令
 */
export function execFFprobe(
  args: string[],
  options: FFmpegExecOptions = {}
): Promise<FFmpegResult> {
  const { timeout = 30000, cwd, onError } = options;

  return new Promise((resolve, reject) => {
    let stdout = '';
    let stderr = '';
    let timeoutId: NodeJS.Timeout | null = null;
    let process: ChildProcess | null = null;

    const cleanup = () => {
      if (timeoutId) {
        clearTimeout(timeoutId);
        timeoutId = null;
      }
    };

    const handleTimeout = () => {
      cleanup();
      if (process) {
        process.kill('SIGKILL');
      }
      reject(new Error(`FFprobe 执行超时 (${timeout}ms)`));
    };

    try {
      process = spawn('ffprobe', args, {
        cwd,
        stdio: ['ignore', 'pipe', 'pipe'],
      });

      timeoutId = setTimeout(handleTimeout, timeout);

      process.stdout?.on('data', (data: Buffer) => {
        stdout += data.toString();
      });

      process.stderr?.on('data', (data: Buffer) => {
        stderr += data.toString();
      });

      process.on('error', (err: Error) => {
        cleanup();
        onError?.(err.message);
        reject(new Error(`FFprobe 进程错误: ${err.message}`));
      });

      process.on('close', (code: number) => {
        cleanup();
        if (code === 0) {
          resolve({ exitCode: code, stdout, stderr });
        } else {
          const error = new Error(`FFprobe 退出码 ${code}: ${stderr.slice(-500)}`);
          onError?.(error.message);
          reject(error);
        }
      });
    } catch (err) {
      cleanup();
      reject(err instanceof Error ? err : new Error(String(err)));
    }
  });
}

/**
 * 验证文件路径安全性
 * 防止路径遍历攻击
 */
export function validateFilePath(filePath: string): string {
  // 规范化路径
  const normalized = path.normalize(filePath);
  
  // 检查是否包含危险的路径遍历
  if (normalized.includes('..')) {
    throw new Error(`非法文件路径: ${filePath}`);
  }
  
  return normalized;
}

/**
 * 安全执行任意命令
 * 使用 spawn 替代 exec，参数通过数组传递避免注入
 */
export function execCommand(
  command: string,
  args: string[],
  options: FFmpegExecOptions = {}
): Promise<FFmpegResult> {
  const { timeout = 60000, cwd, onProgress, onError } = options;

  return new Promise((resolve, reject) => {
    let stdout = '';
    let stderr = '';
    let timeoutId: NodeJS.Timeout | null = null;
    let process: ChildProcess | null = null;

    const cleanup = () => {
      if (timeoutId) {
        clearTimeout(timeoutId);
        timeoutId = null;
      }
    };

    const handleTimeout = () => {
      cleanup();
      if (process) {
        process.kill('SIGKILL');
      }
      reject(new Error(`命令执行超时 (${timeout}ms)`));
    };

    try {
      process = spawn(command, args, {
        cwd,
        stdio: ['ignore', 'pipe', 'pipe'],
      });

      timeoutId = setTimeout(handleTimeout, timeout);

      process.stdout?.on('data', (data: Buffer) => {
        const str = data.toString();
        stdout += str;
        onProgress?.(str);
      });

      process.stderr?.on('data', (data: Buffer) => {
        const str = data.toString();
        stderr += str;
        onProgress?.(str);
      });

      process.on('error', (err: Error) => {
        cleanup();
        onError?.(err.message);
        reject(new Error(`进程错误: ${err.message}`));
      });

      process.on('close', (code: number) => {
        cleanup();
        if (code === 0) {
          resolve({ exitCode: code, stdout, stderr });
        } else {
          const error = new Error(`命令退出码 ${code}: ${stderr.slice(-500)}`);
          onError?.(error.message);
          reject(error);
        }
      });
    } catch (err) {
      cleanup();
      reject(err instanceof Error ? err : new Error(String(err)));
    }
  });
}
