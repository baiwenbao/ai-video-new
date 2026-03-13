import { NextResponse } from 'next/server';
import { DEFAULT_STYLE } from '@/lib/constants/styles';

/**
 * POST /api/styles/[id]/set-default
 * 风格定义已移到代码中，默认风格在代码中定义
 * 返回 405 Method Not Allowed
 */
export async function POST() {
  return NextResponse.json(
    { 
      success: false, 
      error: '风格定义已移到代码中，默认风格在代码中定义为韩漫厚涂风（爆款首选）。' 
    },
    { status: 405 }
  );
}

/**
 * GET /api/styles/[id]/set-default
 * 获取当前默认风格
 */
export async function GET() {
  return NextResponse.json({ 
    success: true, 
    data: DEFAULT_STYLE,
    message: '默认风格为韩漫厚涂风（爆款首选）'
  });
}
