import { NextRequest, NextResponse } from 'next/server';
import { getAllStyles } from '@/lib/constants/styles';
import type { StyleDefinition } from '@/lib/constants/styles';

/**
 * GET /api/styles
 * 获取所有风格列表
 * 
 * 查询参数:
 * - category: 按分类过滤 (可选)
 * - ids: 只返回指定 ID 的风格 (可选)
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const category = searchParams.get('category');
    const idsParam = searchParams.get('ids');

    let styles: readonly StyleDefinition[] = getAllStyles();

    // 按分类过滤
    if (category) {
      styles = styles.filter(s => s.category === category);
    }

    // 按 ID 列表过滤
    if (idsParam) {
      const ids = idsParam.split(',');
      styles = styles.filter(s => ids.includes(s.id));
    }

    return NextResponse.json({ success: true, data: styles });
  } catch (error) {
    console.error('[API] GET /api/styles error:', error);
    return NextResponse.json(
      { success: false, error: '获取风格列表失败' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/styles
 * 风格定义已移到代码中，不支持动态创建
 * 返回 405 Method Not Allowed
 */
export async function POST() {
  return NextResponse.json(
    { 
      success: false, 
      error: '风格定义已移到代码中，不支持动态创建。请修改 src/lib/constants/styles.ts 文件。' 
    },
    { status: 405 }
  );
}
