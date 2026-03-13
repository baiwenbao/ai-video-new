import { AppError } from './AppError';
import { ErrorCode, ErrorCategory } from './types';

/**
 * 判断是否为 AppError
 */
export function isAppError(error: unknown): error is AppError {
  return error instanceof AppError;
}

/**
 * 判断是否为 Mongoose 错误
 */
function isMongooseError(error: unknown): boolean {
  return error != null && 
    typeof error === 'object' && 
    'name' in error && 
    ['ValidationError', 'CastError', 'MongoServerError'].includes((error as { name: string }).name);
}

/**
 * 判断是否为 Zod 错误
 */
export function isZodError(error: unknown): error is import('zod').ZodError {
  return error != null && 
    typeof error === 'object' && 
    'name' in error && 
    (error as { name: string }).name === 'ZodError';
}

/**
 * 处理 Mongoose 错误
 */
function handleMongooseError(error: unknown): AppError {
  if (!error || typeof error !== 'object' || !('name' in error)) {
    return new AppError(ErrorCode.UNKNOWN, '未知数据库错误');
  }

  const mongooseError = error as { name: string; message: string; errors?: Record<string, { message: string }> };

  switch (mongooseError.name) {
    case 'ValidationError':
      return AppError.validation(
        '数据验证失败',
        Object.entries(mongooseError.errors ?? {}).map(([field, err]) => ({
          field,
          message: err.message,
        }))
      );

    case 'CastError':
      return AppError.validation(
        `无效的数据格式：${mongooseError.message}`
      );

    case 'MongoServerError':
      if ('code' in error && (error as { code: number }).code === 11000) {
        return new AppError(ErrorCode.DUPLICATE_NAME, '资源已存在', {
          category: ErrorCategory.BUSINESS,
          statusCode: 409,
        });
      }
      return AppError.external('mongodb', new Error(mongooseError.message));

    default:
      return AppError.external('mongodb', new Error(mongooseError.message));
  }
}

export { isMongooseError, handleMongooseError };
