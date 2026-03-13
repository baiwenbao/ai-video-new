import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db/mongoose';
import { Project } from '@/lib/db/models/Project';
import { synthesizeNarrationsBatch, NarrationSegment, batchSynthesize } from '@/lib/volcengine/audio';
import { isVoiceAvailable } from '@/lib/constants/voices';

const VOLCENGINE_TTS_NARRATION_VOICE = process.env.VOLCENGINE_TTS_NARRATION_VOICE!;
const VOLCENGINE_TTS_NARRATION_SPEED = parseFloat(process.env.VOLCENGINE_TTS_NARRATION_SPEED || '1.0');
const VOLCENGINE_TTS_DEFAULT_VOICE = process.env.VOLCENGINE_TTS_DEFAULT_VOICE || 'zh_male_shaonianzixin_moon_bigtts';
import fs from 'fs/promises';
import path from 'path';

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function POST(_request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params;

    await connectDB();

    const project = await Project.findOne({ 'chapters.id': id });

    if (!project) {
      return NextResponse.json(
        { success: false, error: '章节不存在' },
        { status: 404 }
      );
    }

    const chapter = project.chapters.find((c) => c.id === id);

    if (!chapter) {
      return NextResponse.json(
        { success: false, error: '章节不存在' },
        { status: 404 }
      );
    }

    const narrationSegments: NarrationSegment[] = [];
    for (let i = 0; i < chapter.scenes.length; i++) {
      const scene = chapter.scenes[i];
      if (scene.narration) {
        narrationSegments.push({
          id: `scene_${i}`,
          sceneIndex: i,
          text: typeof scene.narration === 'string' ? scene.narration : scene.narration.text,
          voiceType: VOLCENGINE_TTS_NARRATION_VOICE,
        });
      }
    }

    if (narrationSegments.length === 0) {
      return NextResponse.json(
        { success: false, error: '章节没有旁白内容' },
        { status: 400 }
      );
    }

    if (chapter.audio?.narrationPath) {
      try {
        const fullPath = path.join(process.cwd(), chapter.audio.narrationPath);
        await fs.unlink(fullPath);
      } catch { /* 文件可能不存在 */ }
    }

    const narrationResult = await synthesizeNarrationsBatch(narrationSegments, {
      projectId: project._id.toString(),
      voiceType: VOLCENGINE_TTS_NARRATION_VOICE,
      speed: VOLCENGINE_TTS_NARRATION_SPEED,
    });

    if (!narrationResult.success) {
      return NextResponse.json(
        { success: false, error: narrationResult.error || '音频生成失败' },
        { status: 500 }
      );
    }

    // 更新章节音频信息
    chapter.audio = {
      ...chapter.audio,
      narrationPath: narrationResult.data!.filePath,
      duration: narrationResult.data!.duration,
    };

    // 更新每个场景的音频时间范围
    const sceneTimestamps = narrationResult.data!.sceneTimestamps;
    if (sceneTimestamps) {
      for (const ts of sceneTimestamps) {
        const scene = chapter.scenes[ts.sceneIndex];
        if (scene) {
          if (!scene.audio) {
            scene.audio = { characterPieces: [], bufferTime: 300 };
          }
          scene.audio.narrationRange = [ts.start, ts.end];
        }
      }
    }

    // 生成角色对话语音
    const dialogueItems: Array<{ id: string; text: string; voiceType: string; sceneIndex: number; charIndex: number }> = [];
    for (let sceneIdx = 0; sceneIdx < chapter.scenes.length; sceneIdx++) {
      const scene = chapter.scenes[sceneIdx];
      if (scene.characters) {
        for (let charIdx = 0; charIdx < scene.characters.length; charIdx++) {
          const char = scene.characters[charIdx];
          if (char.dialogue) {
            const charProfile = project.characterLibrary?.find(
              (c: { name: string }) => c.name === char.name
            );
            // 使用角色库中的音色，如果音色不可用则使用默认音色
            const requestedVoice = charProfile?.voice?.voiceType;
            const voiceAvailable = requestedVoice && isVoiceAvailable(requestedVoice);
            const voiceType = voiceAvailable ? requestedVoice : VOLCENGINE_TTS_DEFAULT_VOICE;

            console.log('[regenerate-audio] 角色音色选择:', {
              characterName: char.name,
              requestedVoice,
              voiceAvailable,
              finalVoice: voiceType,
              defaultVoice: VOLCENGINE_TTS_DEFAULT_VOICE
            });

            dialogueItems.push({
              id: `${sceneIdx}_${charIdx}`,
              text: char.dialogue,
              voiceType,
              sceneIndex: sceneIdx,
              charIndex: charIdx,
            });
          }
        }
      }
    }

    console.log('[regenerate-audio] dialogueItems:', dialogueItems.length, dialogueItems.map(d => ({ id: d.id, text: d.text?.substring(0, 20), voiceType: d.voiceType })));

    let dialogueDebug: { success?: boolean; dataKeys?: string[]; filePaths?: Record<string, string | undefined>; errors?: Record<string, string> } = {};

    // 清空旧的角色对话音频记录，避免重复
    for (const scene of chapter.scenes) {
      if (scene.audio) {
        scene.audio.characterPieces = [];
      }
    }

    if (dialogueItems.length > 0) {
      const dialogueResult = await batchSynthesize(
        dialogueItems.map(item => ({
          id: item.id,
          text: item.text,
          voiceType: item.voiceType,
        })),
        project._id.toString()
      );

      dialogueDebug = {
        success: dialogueResult.success,
        dataKeys: dialogueResult.data ? Object.keys(dialogueResult.data) : [],
        filePaths: dialogueResult.data ? Object.fromEntries(
          Object.entries(dialogueResult.data).map(([k, v]) => [k, (v as { filePath?: string }).filePath])
        ) : {},
        errors: dialogueResult.errors,
      };

      if (dialogueResult.success && dialogueResult.data) {
        for (const item of dialogueItems) {
          const result = dialogueResult.data[item.id];
          if (result && result.filePath) {
            const scene = chapter.scenes[item.sceneIndex];
            const char = scene.characters?.[item.charIndex];
            if (char) {
              if (!scene.audio) {
                scene.audio = { characterPieces: [], bufferTime: 300 };
              }

              // 角色音在旁白结束后播放，startTime = narrationRange[1]
              const narrationEnd = scene.audio.narrationRange?.[1] ?? 0;

              scene.audio.characterPieces.push({
                name: char.name,
                path: result.filePath,
                duration: result.duration,
                startTime: narrationEnd,  // 旁白结束后开始
              });
            }
          }
        }
      }
    }

    // ==== 新增：统一按比例重新缩放所有内部 shots 时长 ====
    for (const scene of chapter.scenes) {
      if (!scene.shots || scene.shots.length === 0) continue;

      let actualSceneDuration = 0;

      // 计算其实际音频总时长 (旁白时长 + 对话总时长)
      const narrationStart = scene.audio?.narrationRange?.[0] ?? 0;
      const narrationEnd = scene.audio?.narrationRange?.[1] ?? 0;
      actualSceneDuration += (narrationEnd - narrationStart);

      if (scene.audio?.characterPieces) {
        // 角色的发声是续在旁白之后的，所以最大结束时间直接算到最后一个 pieces.duration 结束
        let maxEnd = narrationEnd;
        for (const piece of scene.audio.characterPieces) {
          const pieceEnd = (piece.startTime ?? narrationEnd) + (piece.duration ?? 0);
          if (pieceEnd > maxEnd) {
            maxEnd = pieceEnd;
          }
        }
        actualSceneDuration = maxEnd - narrationStart;
      }

      // 从 shots 计算 LLM 预估总时长（使用 estimatedDuration 或 actualDuration）
      const llmTotal = scene.shots.reduce((sum: number, s: any) =>
        sum + ((s.actualDuration || s.estimatedDuration) || 0), 0);
      if (llmTotal > 0 && actualSceneDuration > 0) {
        const scale = actualSceneDuration / llmTotal;
        scene.shots.forEach((s: any) => {
          const baseDuration = s.actualDuration || s.estimatedDuration || 0;
          s.actualDuration = Number((baseDuration * scale).toFixed(3));
        });
      }
    }

    await project.save();

    return NextResponse.json({
      success: true,
      data: {
        narrationPath: narrationResult.data!.filePath,
        duration: narrationResult.data!.duration,
        url: narrationResult.data!.url,
        debug: {
          dialogueItemsCount: dialogueItems.length,
          dialogueItems: dialogueItems.map(d => ({ id: d.id, text: d.text?.substring(0, 30), voiceType: d.voiceType })),
          dialogueResult: dialogueDebug,
        },
      },
    });
  } catch (error) {
    console.error('重新生成音频失败:', error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : '重新生成音频失败',
      },
      { status: 500 }
    );
  }
}
