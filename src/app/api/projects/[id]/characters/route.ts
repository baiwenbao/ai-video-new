import { NextRequest, NextResponse } from 'next/server';
import { projectRepository } from '@/lib/db/repositories/ProjectRepository';
import { connectDB } from '@/lib/db/mongoose';

export interface AddCharacterRequest {
  name: string;
  description?: string;
  type?: 'protagonist' | 'major' | 'minor' | 'narrator';
  traits?: string;
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await connectDB();

    const { id: projectId } = await params;
    const body: AddCharacterRequest = await request.json();

    if (!body.name || body.name.trim() === '') {
      return NextResponse.json(
        { success: false, error: '角色名称不能为空' },
        { status: 400 }
      );
    }

    const project = await projectRepository.findById(projectId);
    if (!project) {
      return NextResponse.json(
        { success: false, error: '项目不存在' },
        { status: 404 }
      );
    }

    const characterType = body.type || 'minor';
    const description = body.description?.trim() || `角色 ${body.name.trim()} 的描述`;
    const traits = body.traits?.trim() || '';

    const newCharacter = {
      name: body.name.trim(),
      visual: {
        basePrompt: description,
        traits: {
          appearance: traits,
          ageApparent: '',
          distinctiveFeatures: [],
          temperament: ''
        },
        referenceImages: [],
        outfits: []
      },
      voice: {
        voiceType: 'TTS',
        name: 'Default Voice',
        speed: 1.0
      },
      metadata: {
        firstAppearance: 0,
        appearanceCount: 0,
        type: characterType,
        notes: description || undefined
      }
    };

    project.characterLibrary = project.characterLibrary || [];
    const existingIndex = project.characterLibrary.findIndex(
      (char) => char.name === newCharacter.name
    );

    if (existingIndex >= 0) {
      project.characterLibrary[existingIndex] = {
        ...project.characterLibrary[existingIndex],
        ...newCharacter,
        metadata: project.characterLibrary[existingIndex].metadata
      };
    } else {
      project.characterLibrary.push(newCharacter);
    }

    await project.save();

    return NextResponse.json({
      success: true,
      data: {
        name: newCharacter.name,
        characterType: newCharacter.metadata.type,
        description: newCharacter.visual.basePrompt
      }
    });

  } catch (error) {
    console.error('添加角色失败:', error);
    return NextResponse.json(
      { success: false, error: '添加角色失败' },
      { status: 500 }
    );
  }
}
