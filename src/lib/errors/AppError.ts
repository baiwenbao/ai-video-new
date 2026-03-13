import type { ErrorDetail, ApiErrorResponse } from './types';
import { ErrorCode, ErrorCategory } from './types';

/**
 * 应用错误类
 * 统一错误处理，包含错误码、分类、状态码和详情
 */
export class AppError extends Error {
  public readonly code: ErrorCode;
  public readonly category: ErrorCategory;
  public readonly statusCode: number;
  public readonly details?: ErrorDetail[] | unknown;
  public readonly timestamp: Date;

  constructor(
    code: ErrorCode,
    message: string,
    options: {
      category?: ErrorCategory;
      statusCode?: number;
      details?: ErrorDetail[] | unknown;
      cause?: Error;
    } = {}
  ) {
    super(message, { cause: options.cause });
    this.name = 'AppError';
    this.code = code;
    this.category = options.category ?? ErrorCategory.SYSTEM;
    this.statusCode = options.statusCode ?? 500;
    this.details = options.details;
    this.timestamp = new Date();
    
    // 保持正确的原型链
    Object.setPrototypeOf(this, AppError.prototype);
  }

  /**
   * 创建资源未找到错误
   */
  static notFound(
    resource: string,
    id: string,
    options: { cause?: Error } = {}
  ): AppError {
    const codeMap: Record<string, ErrorCode> = {
      Project: ErrorCode.PROJECT_NOT_FOUND,
      Chapter: ErrorCode.CHAPTER_NOT_FOUND,
      Scene: ErrorCode.SCENE_NOT_FOUND,
      Character: ErrorCode.CHARACTER_NOT_FOUND,
      Task: ErrorCode.TASK_NOT_FOUND,
    };
    
    return new AppError(
      codeMap[resource] ?? ErrorCode.NOT_FOUND,
      `${resource} not found: ${id}`,
      {
        category: ErrorCategory.BUSINESS,
        statusCode: 404,
        cause: options.cause,
      }
    );
  }

  /**
   * 创建验证错误
   */
  static validation(
    message: string,
    details?: ErrorDetail[] | unknown,
    options: { cause?: Error } = {}
  ): AppError {
    return new AppError(ErrorCode.VALIDATION_ERROR, message, {
      category: ErrorCategory.VALIDATION,
      statusCode: 400,
      details,
      cause: options.cause,
    });
  }

  /**
   * 创建外部服务错误
   */
  static external(
    service: 'volcengine_tts' | 'volcengine_image' | 'volcengine_video' | 'volcengine_llm' | 'mongodb',
    originalError: Error,
    context?: string
  ): AppError {
    const codeMap: Record<string, ErrorCode> = {
      volcengine_tts: ErrorCode.VOLCENGINE_TTS_ERROR,
      volcengine_image: ErrorCode.VOLCENGINE_IMAGE_ERROR,
      volcengine_video: ErrorCode.VOLCENGINE_VIDEO_ERROR,
      volcengine_llm: ErrorCode.VOLCENGINE_LLM_ERROR,
      mongodb: ErrorCode.MONGODB_ERROR,
    };

    const serviceNames: Record<string, string> = {
      volcengine_tts: '火山引擎 TTS',
      volcengine_image: '火山引擎图像生成',
      volcengine_video: '火山引擎视频生成',
      volcengine_llm: '火山方舟大模型',
      mongodb: 'MongoDB',
    };

    return new AppError(
      codeMap[service] ?? ErrorCode.UNKNOWN,
      `${serviceNames[service] ?? service} 错误${context ? `: ${context}` : ''}`,
      {
        category: ErrorCategory.EXTERNAL,
        statusCode: 502,
        details: {
          originalMessage: originalError.message,
          stack: originalError.stack,
        },
        cause: originalError,
      }
    );
  }

  /**
   * 创建任务错误
   */
  static task(
    code: ErrorCode.TASK_TIMEOUT | ErrorCode.TASK_FAILED | ErrorCode.TASK_ALREADY_RUNNING,
    message: string,
    options: { details?: unknown; cause?: Error } = {}
  ): AppError {
    const statusCode = code === ErrorCode.TASK_ALREADY_RUNNING ? 409 : 500;
    return new AppError(code, message, {
      category: ErrorCategory.BUSINESS,
      statusCode,
      details: options.details,
      cause: options.cause,
    });
  }

  /**
   * 创建状态转换错误
   */
  static invalidTransition(
    currentStatus: string,
    targetStatus: string,
    resource: string
  ): AppError {
    return new AppError(ErrorCode.INVALID_STATUS_TRANSITION, 
      `${resource} 无法从 "${currentStatus}" 状态转换到 "${targetStatus}" 状态`,
      {
        category: ErrorCategory.BUSINESS,
        statusCode: 400,
        details: { currentStatus, targetStatus, resource },
      }
    );
  }

  /**
   * 转换为 API 响应格式
   */
  toApiResponse(): ApiErrorResponse {
    return {
      success: false,
      error: this.code,
      message: this.message,
      details: this.details,
    };
  }
}
