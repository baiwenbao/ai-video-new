import { NextResponse } from 'next/server';
import { AppError } from './AppError';
import { ErrorCode, ErrorCategory } from './types';
import type { ApiErrorResponse } from './types';
import { isAppError, isMongooseError, isZodError, handleMongooseError } from './error-handlers';

/**
 * 处理 API 错误并返回统一格式的响应
 */
export function handleApiError(error: unknown): NextResponse<ApiErrorResponse> {
  // 已知的 AppError
  if (isAppError(error)) {
    console.error(`[${error.category}] ${error.code}: ${error.message}`, {
      details: error.details,
      stack: error.cause instanceof Error ? error.cause.stack : undefined,
    });

    return NextResponse.json(error.toApiResponse(), { 
      status: error.statusCode 
    });
  }

  // Mongoose 错误
  if (isMongooseError(error)) {
    const appError = handleMongooseError(error);
    return NextResponse.json(appError.toApiResponse(), { 
      status: appError.statusCode 
    });
  }

  // Zod 验证错误
  if (isZodError(error)) {
    const appError = AppError.validation(
      '请求参数验证失败',
      error.issues.map((e) => ({
        field: e.path.join('.'),
        message: e.message,
      }))
    );
    return NextResponse.json(appError.toApiResponse(), { 
      status: 400 
    });
  }

  // 未知错误
  console.error('[system] UNKNOWN ERROR:', error);
  
  const unknownError = new AppError(
    ErrorCode.UNKNOWN,
    '服务器内部错误',
    {
      category: ErrorCategory.SYSTEM,
      statusCode: 500,
      details: error instanceof Error ? { message: error.message } : undefined,
    }
  );

  return NextResponse.json(unknownError.toApiResponse(), { 
    status: 500 
  });
}

// 导出所有类型和类
export { AppError } from './AppError';
export { ErrorCode, ErrorCategory } from './types';
export type { ApiErrorResponse, ErrorDetail } from './types';
export { isAppError, isZodError } from './error-handlers';
