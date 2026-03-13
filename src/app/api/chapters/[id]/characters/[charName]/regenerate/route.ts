import { NextRequest, NextResponse } from 'next/server';
import { regenerateCharacterImage } from '@/lib/services/chapterProcessor';
import { projectRepository } from '@/lib/db/repositories';
import { selectVoiceForCharacter } from '@/lib/services/voiceSelector';
import type { IProject } from '@/lib/db/models/Project';

type ICharacterProfile = IProject['characterLibrary'][number];

async function handleRegenerateVoice(projectId: string, charName: string) {
  const project = await projectRepository.findById(projectId);
  if (!project) {
    return NextResponse.json({ success: false, error: '项目不存在' }, { status: 404 });
  }

  const character = project.characterLibrary.find(
    (char: ICharacterProfile) => char.name === charName
  );
  if (!character) {
    return NextResponse.json(
      { success: false, error: `角色 "${charName}" 不存在` },
      { status: 404 }
    );
  }

  const traits = [...(character.visual?.traits?.distinctiveFeatures || [])];
  const appearance = character.visual?.traits?.appearance || character.visual?.basePrompt || '无描述';
  console.log('[regenerateVoice] Character:', character.name, 'Description:', appearance, 'Traits:', traits);
  const newVoice = await selectVoiceForCharacter({
    name: character.name,
    description: appearance,
    traits: traits,
    role: character.metadata?.type === 'protagonist' ? 'protagonist' :
          character.metadata?.type === 'major' ? 'supporting' : 'minor',
  });

  console.log('[regenerateVoice] Selected voice:', newVoice.name, '(', newVoice.voiceType, ')');
  const updatedCharacter: ICharacterProfile = {
    name: character.name,
    visual: character.visual,
    voice: {
      voiceType: newVoice.voiceType,
      name: newVoice.name,
      speed: newVoice.speed,
      pitch: newVoice.pitch,
    },
    metadata: character.metadata,
  };

  const updatedLibrary = project.characterLibrary.map((char: ICharacterProfile) =>
    char.name === charName ? updatedCharacter : char
  );

  await projectRepository.updateCharacterLibrary(projectId, updatedLibrary);

  return NextResponse.json({
    success: true,
    data: { character: updatedCharacter, voice: updatedCharacter.voice },
  });
}

/** POST /api/chapters/[id]/characters/[charName]/regenerate - 重新生成指定角色的基准图或音色 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; charName: string }> }
) {
  try {
    const { id: chapterId, charName } = await params;
    const body = await request.json();
    const { projectId } = body;

    const { searchParams } = new URL(request.url);
    const type = searchParams.get('type') || 'image';

    if (type !== 'image' && type !== 'voice') {
      return NextResponse.json(
        { success: false, error: '无效的 type 参数，必须是 image 或 voice' },
        { status: 400 }
      );
    }

    if (!projectId) {
      return NextResponse.json(
        { success: false, error: '缺少 projectId' },
        { status: 400 }
      );
    }

    if (type === 'voice') {
      return handleRegenerateVoice(projectId, decodeURIComponent(charName));
    }

    const result = await regenerateCharacterImage(projectId, chapterId, decodeURIComponent(charName));

    if (!result.success) {
      return NextResponse.json(
        { success: false, error: result.error },
        { status: 500 }
      );
    }

    // 返回完整项目以更新前端状态
    const updatedProject = await projectRepository.findById(projectId);
    if (!updatedProject) {
      return NextResponse.json(
        { success: false, error: '项目不存在' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: updatedProject,
    });
  } catch (error) {
    console.error('Regenerate character error:', error);
    return NextResponse.json(
      { success: false, error: '重新生成角色失败' },
      { status: 500 }
    );
  }
}
