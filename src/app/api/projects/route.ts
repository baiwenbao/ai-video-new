
import { NextRequest, NextResponse } from 'next/server';
import { projectRepository } from '@/lib/db/repositories/ProjectRepository';
import { createProjectSchema } from '@/lib/db/validators/project';
import { connectDB } from '@/lib/db/mongoose';
import { isValidStyleId } from '@/lib/constants/styles';

export async function GET() {
  try {
    await connectDB();
    const projects = await projectRepository.findAll();
    return NextResponse.json({ success: true, data: projects });
  } catch {
    return NextResponse.json(
      { success: false, error: '获取项目失败' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    await connectDB();
    const body = await request.json();
    const validated = createProjectSchema.parse(body);

    // 🔥 验证风格 ID 是否有效（使用代码中的风格定义）
    if (validated.styleId && !isValidStyleId(validated.styleId)) {
      return NextResponse.json(
        { success: false, error: `风格不存在：${validated.styleId}` },
        { status: 400 }
      );
    }
    
    const chapters = (validated.chapters || []).map((ch, idx) => ({
      id: `chapter_${Date.now()}_${idx}`,
      order: ch.order || idx + 1,
      title: ch.title || `第${idx + 1}章`,
      novelContent: ch.novelContent || ch.content,
      scenes: [],
      audio: {},
      status: 'pending' as const,
      assets: {},
      createdAt: new Date(),
      updatedAt: new Date(),
    }));
    
    if (validated.novelContent && chapters.length === 0) {
      chapters.push({
        id: `chapter_${Date.now()}_0`,
        order: 1,
        title: '第1章',
        novelContent: validated.novelContent,
        scenes: [],
        audio: {},
        status: 'pending' as const,
        assets: {},
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    }
    
    const projectData = {
      name: validated.name,
      description: validated.description,
      status: 'draft' as const,
      chapters,
      chapterOrder: chapters.map(c => c.id),
      characterLibrary: [],
      settings: {
        artStyle: { 
          name: '动漫风格', 
          styleId: validated.styleId,
          modifiers: [] 
        },
        narrationVoice: { voiceType: 'BV001_streaming', name: '默认旁白' },
        defaultMotionType: 'static' as const,
      },
      output: {
        outputStrategy: 'per_chapter' as const,
      },
    };
    
    const project = await projectRepository.create(projectData);
    return NextResponse.json({ success: true, data: project }, { status: 201 });
  } catch (error) {
    console.error('Create project error:', error);
    return NextResponse.json(
      { success: false, error: '创建项目失败' },
      { status: 500 }
    );
  }
}
