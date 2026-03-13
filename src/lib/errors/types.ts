/**
 * 错误码枚举
 * 用于标识不同类型的错误，便于前端处理和日志追踪
 */
export enum ErrorCode {
  // 通用错误
  UNKNOWN = 'UNKNOWN',
  INVALID_PARAMS = 'INVALID_PARAMS',
  INVALID_BODY = 'INVALID_BODY',
  NOT_FOUND = 'NOT_FOUND',
  UNAUTHORIZED = 'UNAUTHORIZED',
  FORBIDDEN = 'FORBIDDEN',
  
  // 业务错误
  PROJECT_NOT_FOUND = 'PROJECT_NOT_FOUND',
  CHAPTER_NOT_FOUND = 'CHAPTER_NOT_FOUND',
  SCENE_NOT_FOUND = 'SCENE_NOT_FOUND',
  CHARACTER_NOT_FOUND = 'CHARACTER_NOT_FOUND',
  TASK_NOT_FOUND = 'TASK_NOT_FOUND',
  INVALID_STATUS_TRANSITION = 'INVALID_STATUS_TRANSITION',
  DUPLICATE_NAME = 'DUPLICATE_NAME',
  
  // 外部服务错误
  VOLCENGINE_TTS_ERROR = 'VOLCENGINE_TTS_ERROR',
  VOLCENGINE_IMAGE_ERROR = 'VOLCENGINE_IMAGE_ERROR',
  VOLCENGINE_VIDEO_ERROR = 'VOLCENGINE_VIDEO_ERROR',
  VOLCENGINE_LLM_ERROR = 'VOLCENGINE_LLM_ERROR',
  MONGODB_ERROR = 'MONGODB_ERROR',
  
  // 任务错误
  TASK_TIMEOUT = 'TASK_TIMEOUT',
  TASK_FAILED = 'TASK_FAILED',
  TASK_ALREADY_RUNNING = 'TASK_ALREADY_RUNNING',
  
  // 验证错误
  VALIDATION_ERROR = 'VALIDATION_ERROR',
  EMPTY_CONTENT = 'EMPTY_CONTENT',
  INVALID_FORMAT = 'INVALID_FORMAT',
}

/**
 * 错误分类
 * 用于区分错误来源，便于监控和告警
 */
export enum ErrorCategory {
  VALIDATION = 'validation',   // 输入验证错误
  BUSINESS = 'business',       // 业务逻辑错误
  EXTERNAL = 'external',       // 外部服务错误
  SYSTEM = 'system',           // 系统内部错误
}

/**
 * 错误详情接口
 */
export interface ErrorDetail {
  field?: string;
  message: string;
  value?: unknown;
}

/**
 * API 错误响应格式
 */
export interface ApiErrorResponse {
  success: false;
  error: ErrorCode;
  message: string;
  details?: ErrorDetail[] | unknown;
  requestId?: string;
}
