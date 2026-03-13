import { NextRequest, NextResponse } from 'next/server';
import { projectRepository } from '@/lib/db/repositories/ProjectRepository';
import { connectDB } from '@/lib/db/mongoose';
import { VOICE_LIBRARY } from '@/lib/constants/voices';

export interface UpdateCharacterVoiceRequest {
  name: string;
  voice: {
    voiceType: string;
    name: string;
    speed?: number;
    pitch?: number;
  };
}

/**
 * 更新角色音色
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await connectDB();

    const { id: projectId } = await params;
    const body: UpdateCharacterVoiceRequest[] = await request.json();

    if (!Array.isArray(body) || body.length === 0) {
      return NextResponse.json(
        { success: false, error: '请求数据格式错误' },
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

    const updated: Array<{ name: string; success: boolean; error?: string }> = [];

    for (const item of body) {
      if (!item.name || !item.voice?.voiceType) {
        updated.push({ name: item.name || 'unknown', success: false, error: '参数不完整' });
        continue;
      }

      // 验证音色是否可用（检查 available 字段，undefined 或 true 都表示可用）
      const voiceConfig = VOICE_LIBRARY[item.voice.voiceType];
      if (!voiceConfig || voiceConfig.available === false) {
        updated.push({ 
          name: item.name, 
          success: false, 
          error: `音色 ${item.voice.voiceType} 不可用` 
        });
        continue;
      }

      const character = project.characterLibrary.find(c => c.name === item.name);
      if (!character) {
        updated.push({ name: item.name, success: false, error: '角色不存在' });
        continue;
      }

      // 更新音色
      character.voice = {
        voiceType: item.voice.voiceType,
        name: item.voice.name || voiceConfig.name,
        speed: item.voice.speed ?? voiceConfig.speed,
        pitch: item.voice.pitch ?? voiceConfig.pitch,
      };

      updated.push({ name: item.name, success: true });
    }

    await project.save();

    return NextResponse.json({
      success: true,
      data: { updated },
    });

  } catch (error) {
    console.error('更新角色音色失败:', error);
    return NextResponse.json(
      { success: false, error: '更新角色音色失败' },
      { status: 500 }
    );
  }
}
