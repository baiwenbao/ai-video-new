import { NextRequest, NextResponse } from 'next/server';
import { getStyleById, getAllStyles, isValidStyleId } from '@/lib/constants/styles';

/**
 * GET /api/styles/[id]
 * 获取指定风格的详细信息
 * 
 * 支持 ID 或名称查询:
 * - /api/styles/manhwa-thick-painting
 * - /api/styles/by-name/韩漫厚涂风
 */
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    
    // 支持 by-name 前缀按名称查询
    if (id === 'by-name') {
      const { searchParams } = new URL(_request.url);
      const name = searchParams.get('name');
      
      if (!name) {
        return NextResponse.json(
          { success: false, error: '缺少 name 参数' },
          { status: 400 }
        );
      }
      
      const styles = getAllStyles();
      const style = styles.find(s => s.name === name);
      
      if (!style) {
        return NextResponse.json(
          { success: false, error: '风格不存在' },
          { status: 404 }
        );
      }
      
      return NextResponse.json({ success: true, data: style });
    }
    
    const style = getStyleById(id);
    
    // 检查是否找到风格（未找到返回默认风格）
    if (id && !isValidStyleId(id)) {
      // 返回默认风格，但添加警告
      return NextResponse.json({ 
        success: true, 
        data: style,
        warning: `风格 ID "${id}" 不存在，返回默认风格` 
      });
    }

    return NextResponse.json({ success: true, data: style });
  } catch (error) {
    console.error(`[API] GET /api/styles error:`, error);
    return NextResponse.json(
      { success: false, error: '获取风格失败' },
      { status: 500 }
    );
  }
}

/**
 * PUT /api/styles/[id]
 * 风格定义已移到代码中，不支持动态更新
 * 返回 405 Method Not Allowed
 */
export async function PUT() {
  return NextResponse.json(
    { 
      success: false, 
      error: '风格定义已移到代码中，不支持动态更新。请修改 src/lib/constants/styles.ts 文件。' 
    },
    { status: 405 }
  );
}

/**
 * DELETE /api/styles/[id]
 * 风格定义已移到代码中，不支持动态删除
 * 返回 405 Method Not Allowed
 */
export async function DELETE() {
  return NextResponse.json(
    { 
      success: false, 
      error: '风格定义已移到代码中，不支持动态删除。请修改 src/lib/constants/styles.ts 文件。' 
    },
    { status: 405 }
  );
}
