
import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db/mongoose';
import { Project } from '@/lib/db/models/Project';
import { getStyleById } from '@/lib/constants/styles';
import { rewriteCharacterPromptWithStyle } from '@/lib/services/characterPromptRewriter';

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string; charName: string }> }
) {
  try {
    const { id: projectId, charName } = await params;
    const decodedCharName = decodeURIComponent(charName);

    await connectDB();

    const project = await Project.findById(projectId);
    if (!project) {
      return NextResponse.json(
        { success: false, error: '项目不存在' },
        { status: 404 }
      );
    }

    const character = project.characterLibrary?.find((char: { name: string }) => char.name === decodedCharName);
    if (!character) {
      return NextResponse.json(
        { success: false, error: `角色「${decodedCharName}」不存在` },
        { status: 404 }
      );
    }

    const oldPrompt = character.visual?.basePrompt;
    if (!oldPrompt) {
      return NextResponse.json(
        { success: false, error: '角色提示词不存在，无法重新生成' },
        { status: 400 }
      );
    }

    const artStyle = project.settings?.artStyle;
    if (!artStyle || !artStyle.styleId) {
      return NextResponse.json(
        { success: false, error: '项目未设置艺术风格' },
        { status: 400 }
      );
    }

    // 使用代码中的风格定义，而非数据库查询（风格 ID 是字符串而非 ObjectId）
    const style = getStyleById(artStyle.styleId);

    const traits = character.visual?.traits || {};

    const newPromptResult = await rewriteCharacterPromptWithStyle(
      oldPrompt,
      {
        positive: style.promptConfig.positive,
        negative: style.promptConfig.negative,
        name: style.name,
      },
      traits
    );

    if (!newPromptResult.success || !newPromptResult.prompt) {
      return NextResponse.json(
        { success: false, error: newPromptResult.error || '生成新提示词失败' },
        { status: 500 }
      );
    }

    character.visual.basePrompt = newPromptResult.prompt;
    await project.save();

    return NextResponse.json({
      success: true,
      data: {
        characterName: decodedCharName,
        oldPrompt,
        newPrompt: newPromptResult.prompt,
        styleName: style.name
      }
    });
  } catch (error) {
    console.error('重新生成提示词失败:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : '服务器错误'
      },
      { status: 500 }
    );
  }
}
