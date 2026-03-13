import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db/mongoose';
import { migrateProjectToMultiChapter, migrateAllProjects } from '@/lib/db/migrations/migrateToMultiChapter';

export async function POST(request: NextRequest) {
  try {
    await connectDB();
    
    const body = await request.json().catch(() => ({}));
    const { projectId, migrateAll } = body;

    if (migrateAll) {
      const results = await migrateAllProjects();
      return NextResponse.json({ 
        success: true, 
        data: { 
          migrated: results.filter(r => r.success).length,
          failed: results.filter(r => !r.success).length,
          details: results 
        } 
      });
    }

    if (!projectId) {
      return NextResponse.json(
        { success: false, error: '请提供 projectId 或设置 migrateAll: true' },
        { status: 400 }
      );
    }

    const migrated = await migrateProjectToMultiChapter(projectId);
    return NextResponse.json({ success: true, data: migrated });
  } catch (error) {
    const message = error instanceof Error ? error.message : '迁移失败';
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}
