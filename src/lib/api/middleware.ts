/**
 * API 中间件工具
 * 包含错误处理、校验、认证、分页等通用功能
 */

import { NextRequest, NextResponse } from 'next/server';
import z from 'zod';
import { AppError, ErrorCode, ErrorCategory, handleApiError } from '@/lib/errors';

/**
 * API 处理器类型
 */
export type ApiHandler<TResponse = unknown> = (
  request: ValidatedRequest,
  context: { params: Record<string, string> }
) => Promise<NextResponse<ApiResponse<TResponse>>>;

/**
 * API 响应类型
 */
export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
  details?: unknown;
}

/**
 * 扩展的请求类型，包含验证后的 body
 */
export interface ValidatedRequest extends NextRequest {
  validatedBody?: unknown;
}

/**
 * 中间件配置选项
 */
export interface MiddlewareOptions {
  /** 请求体验证 Schema */
  validateBody?: z.ZodType<unknown>;
  /** URL 参数验证 Schema */
  validateParams?: z.ZodType<Record<string, string>>;
  /** 是否需要认证 */
  requireAuth?: boolean;
  /** 限流配置 */
  rateLimit?: {
    windowMs: number;
    max: number;
  };
}

/**
 * 创建带中间件的 API 处理器
 * 
 * @example
 * ```typescript
 * export const POST = withMiddleware(
 *   async (request, { params }) => {
 *     const body = request.validatedBody as ProjectCreateInput;
 *     const project = await createProject(body);
 *     return successResponse(project);
 *   },
 *   {
 *     validateBody: ProjectCreateSchema,
 *     validateParams: z.object({ id: z.string() }),
 *   }
 * );
 * ```
 */
export function withMiddleware<TResponse>(
  handler: ApiHandler<TResponse>,
  options: MiddlewareOptions = {}
): ApiHandler<TResponse> {
  return async (request, context) => {
    try {
      // 1. 参数验证
      if (options.validateParams) {
        const result = options.validateParams.safeParse(context.params);
        if (!result.success) {
          const error = AppError.validation(
            'URL 参数验证失败',
            result.error.issues.map((e) => ({
              field: e.path.join('.'),
              message: e.message,
            }))
          );
          return handleApiError(error);
        }
        // 更新验证后的 params
        context = { ...context, params: result.data };
      }

      // 2. Body 验证
      if (options.validateBody) {
        const body = await parseRequestBody(request);
        const result = options.validateBody.safeParse(body);
        if (!result.success) {
          const error = AppError.validation(
            '请求体验证失败',
            result.error.issues.map((e) => ({
              field: e.path.join('.'),
              message: e.message,
            }))
          );
          return handleApiError(error);
        }
        // 注入验证后的 body
        (request as ValidatedRequest).validatedBody = result.data;
      }

      // 3. 认证检查
      if (options.requireAuth) {
        const isAuthenticated = await checkAuthentication(request);
        if (!isAuthenticated) {
          const error = new AppError(ErrorCode.UNAUTHORIZED, '未授权访问', {
            category: ErrorCategory.VALIDATION,
            statusCode: 401,
          });
          return handleApiError(error);
        }
      }

      // 4. 限流检查
      if (options.rateLimit) {
        const isAllowed = await checkRateLimit(request, options.rateLimit);
        if (!isAllowed) {
          const error = new AppError(ErrorCode.FORBIDDEN, '请求过于频繁，请稍后重试', {
            category: ErrorCategory.VALIDATION,
            statusCode: 429,
          });
          return handleApiError(error);
        }
      }

      // 5. 执行 handler
      return await handler(request, context);

    } catch (error) {
      return handleApiError(error);
    }
  };
}

/**
 * 解析请求体
 */
async function parseRequestBody(request: NextRequest): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return undefined;
  }
}

/**
 * 认证检查（占位符）
 */
async function checkAuthentication(_request: NextRequest): Promise<boolean> {
  // TODO: 实现实际的认证逻辑
  // 例如：检查 session cookie、JWT token 等
  return true;
}

/**
 * 限流检查（占位符）
 */
async function checkRateLimit(
  _request: NextRequest,
  _options: MiddlewareOptions['rateLimit']
): Promise<boolean> {
  // TODO: 实现实际的限流逻辑
  // 可以使用 Redis 存储 IP 请求次数
  return true;
}

/**
 * 创建成功的 API 响应
 */
export function successResponse<T>(data: T, status: number = 200): NextResponse<ApiResponse<T>> {
  return NextResponse.json(
    { success: true, data },
    { status }
  );
}

/**
 * 创建分页 API 响应
 */
export interface PaginatedData<T> {
  items: T[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
}

export function paginatedResponse<T>(
  items: T[],
  total: number,
  page: number,
  pageSize: number
): NextResponse<ApiResponse<PaginatedData<T>>> {
  const totalPages = Math.ceil(total / pageSize);
  
  return NextResponse.json(
    {
      success: true,
      data: {
        items,
        pagination: {
          page,
          pageSize,
          total,
          totalPages,
        },
      },
    },
    { status: 200 }
  );
}

/**
 * 创建空响应（204 No Content）
 */
export function noContentResponse(): NextResponse {
  return new NextResponse(null, { status: 204 });
}

/**
 * 创建重定向响应
 */
export function redirectResponse(url: string, status: number = 302): NextResponse {
  return NextResponse.redirect(new URL(url), { status });
}

/**
 * 从 URL 查询参数解析分页选项
 */
export function parsePaginationParams(searchParams: URLSearchParams): {
  page: number;
  pageSize: number;
} {
  const page = parseInt(searchParams.get('page') ?? '1', 10);
  const pageSize = parseInt(searchParams.get('pageSize') ?? '20', 10);

  return {
    page: Math.max(1, isNaN(page) ? 1 : page),
    pageSize: Math.min(100, Math.max(1, isNaN(pageSize) ? 20 : pageSize)),
  };
}

/**
 * 从 URL 查询参数解析排序选项
 */
export function parseSortParams(
  searchParams: URLSearchParams,
  allowedFields: string[]
): { field: string; order: 'asc' | 'desc' } | null {
  const sortField = searchParams.get('sortBy');
  const sortOrder = searchParams.get('sortOrder');

  if (!sortField || !allowedFields.includes(sortField)) {
    return null;
  }

  return {
    field: sortField,
    order: sortOrder === 'desc' ? 'desc' : 'asc',
  };
}

/**
 * 从 URL 查询参数解析筛选选项
 */
export function parseFilterParams(searchParams: URLSearchParams): Record<string, string> {
  const filters: Record<string, string> = {};
  
  for (const [key, value] of searchParams.entries()) {
    // 排除分页、排序等内置参数
    if (!['page', 'pageSize', 'sortBy', 'sortOrder'].includes(key)) {
      filters[key] = value;
    }
  }
  
  return filters;
}

/**
 * Error handling wrapper for API routes
 * Specifically handles API route errors and returns standard error formats
 * This provides an alternative, lighter approach than the full withMiddleware function
 */
export function withErrorHandler(
  handler: (
    req: NextRequest,
    ctx: { params: Record<string, string> }
  ) => Promise<NextResponse | Response>
): (
  req: NextRequest,
  ctx: { params: Record<string, string> }
) => Promise<NextResponse> {
  return async (
    req: NextRequest,
    ctx: { params: Record<string, string> }
  ): Promise<NextResponse> => {
    try {
      const result = await handler(req, ctx);
      // If handler returns NextResponse, return as is
      if (result instanceof NextResponse) {
        return result;
      }
      // Otherwise return the response
      return result as NextResponse;
    } catch (error) {
      console.error('API Error:', error);
      
      // Handle AppError specifically with proper status codes
      if (error instanceof AppError) {
        return NextResponse.json(
          {
            success: false,
            error: error.code,
            message: error.message,
            details: error.details,
          },
          { status: error.statusCode }
        );
      }
      
      // Handle Zod validation errors
      if (error && typeof error === 'object' && 'name' in error && (error as { name: unknown }).name === 'ZodError') {
        if (error instanceof z.ZodError) {
          return NextResponse.json({
            success: false,
            error: 'VALIDATION_ERROR',
            message: 'Validation failed',
            details: error.issues.map((issue) => ({
              field: (issue.path as (string | number | symbol)[]).join('.'),
              message: issue.message,
              code: issue.code,
            })),
          },
          { status: 400 });
        }
      }
      
      // Handle generic errors
      return NextResponse.json(
        {
          success: false,
          error: 'INTERNAL_SERVER_ERROR',
          message: error instanceof Error ? error.message : 'An unexpected error occurred',
        },
        { status: 500 }
      );
    }
  };
}