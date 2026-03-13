import { getProjectAndChapter, saveProject } from './utils';
import { synthesizeNarrationsBatch, batchSynthesize } from '@/lib/volcengine/audio';
import { generateAudioEffects } from './audioEffectService';
import type { StepResult, AudioStepData } from './types';
import type { SceneShot } from '@/types/domain/scene';

/**
 * 类型守卫：检查 shot 是否有 durationWeight 字段
 */
function hasDurationWeight(shot: SceneShot | any): shot is SceneShot & { durationWeight: number } {
  return shot && typeof shot.durationWeight === 'number';
}

/**
 * 获取 shot 的时长权重（带默认值）
 */
function getShotWeight(shot: SceneShot | any): number {
  return hasDurationWeight(shot) ? shot.durationWeight : 1.0;
}

/**
 * 验证音色是否与当前的资源 ID (Resource ID) 兼容
 */
function sanitizeVoice(voiceType: string): string {
  const resourceId = process.env.VOLCENGINE_TTS_RESOURCE_ID || 'seed-tts-1.0';
  const defaultVoice = process.env.VOLCENGINE_TTS_DEFAULT_VOICE || 'zh_male_shaonianzixin_moon_bigtts';

  if (resourceId === 'seed-tts-1.0') {
    // SeedTTS 1.0 (豆包模型) 仅支持特定前缀或后缀的音色
    const isSeedVoice = voiceType.includes('_moon_bigtts') ||
      voiceType.includes('_mars_bigtts') ||
      voiceType.startsWith('ICL_zh_');

    if (!isSeedVoice) {
      console.warn(`[sanitizeVoice] 音色 ${voiceType} 可能与 seed-tts-1.0 不兼容，降级为默认音色 ${defaultVoice}`);
      return defaultVoice;
    }
  }
  return voiceType;
}

/**
 * 生成章节音频（旁白 TTS + 角色 TTS）
 * v7.2.0 优化：支持对话拆分为独立分镜，精确计算时间轴
 * 
 * @param projectId 项目 ID
 * @param chapterId 章节 ID
 * @returns 音频数据和场景时间戳
 */
export async function generateAudio(
  projectId: string,
  chapterId: string
): Promise<StepResult<AudioStepData>> {
  try {
    // 直接使用 Mongoose 查询，避免 repository 可能的数据转换问题
    const result = await getProjectAndChapter(projectId, chapterId);
    if (!result) {
      return { success: false, error: 'Project or chapter not found' };
    }

    const { project, chapter } = result;

    // v7.1.0: 通过字段检测判断音频是否已生成
    if (!chapter.audio?.narrationPath && chapter.scenes.length === 0) {
      return { success: false, error: 'Chapter must be parsed first' };
    }

    // v7.2.0: 检测是否为对话分镜模式
    const hasDialogueScenes = chapter.scenes.some(s => s.sceneType === 'dialogue');

    // 1. 生成旁白 TTS（处理所有非对话分镜 or 所有分镜）
    const isActuallyDialogue = (s: any) => s.sceneType === 'dialogue' || (s.shots && s.shots.some((sh: any) => sh.lipSyncText && sh.type === 'speaker'));

    const narrationSegments = chapter.scenes
      .map((scene, index) => ({ scene, index }))
      .filter(({ scene }) => !isActuallyDialogue(scene) || !hasDialogueScenes)
      .map(({ scene, index }) => ({
        id: `scene_${index}`,
        sceneIndex: index,
        text: (typeof scene.narration === 'string' ? scene.narration : scene.narration?.text) || '',
        voiceType: sanitizeVoice(process.env.VOLCENGINE_TTS_NARRATION_VOICE || 'zh_female_zhixingnvsheng_mars_bigtts'),
      }))
      .filter((s) => s.text);

    console.log('[generateAudio] narrationSegments count:', narrationSegments.length);

    let narrationPath = '';
    let narrationDuration = 0;
    let sceneTimestamps: Array<{ sceneIndex: number; start: number; end: number }> = [];

    if (narrationSegments.length > 0) {
      const ttsResult = await synthesizeNarrationsBatch(narrationSegments, {
        voiceType: process.env.VOLCENGINE_TTS_NARRATION_VOICE!,
        projectId,
        speed: Number(process.env.VOLCENGINE_TTS_NARRATION_SPEED),
      });

      if (!ttsResult.success || !ttsResult.data?.filePath) {
        chapter.error = {
          step: 'generateAudio',
          message: 'Narration TTS failed: ' + (ttsResult.error || 'Unknown error'),
          timestamp: new Date(),
        };
        return {
          success: false,
          error: ttsResult.error || 'Narration TTS failed',
        };
      }

      narrationPath = ttsResult.data.filePath;
      narrationDuration = ttsResult.data.duration;
      sceneTimestamps = ttsResult.data.sceneTimestamps || [];
    }

    // 2. 生成角色 TTS
    const dialogueItems: Array<{
      id: string;
      sceneIndex: number;
      charIndex: number;
      text: string;
      voiceType: string;
    }> = [];

    for (let sceneIdx = 0; sceneIdx < chapter.scenes.length; sceneIdx++) {
      const scene = chapter.scenes[sceneIdx];
      const dialogueShot = scene.shots?.find(shot => shot.type === 'speaker' && shot.lipSyncText);
      if (hasDialogueScenes && (scene.sceneType === 'dialogue' || dialogueShot)) {
        if (dialogueShot) {
          const mainCharName = dialogueShot.characterNames?.[0];
          const charProfile = project.characterLibrary.find(c => c.name === mainCharName);
          const rawVoice = charProfile?.voice?.voiceType || process.env.VOLCENGINE_TTS_DEFAULT_VOICE || 'zh_male_shaonianzixin_moon_bigtts';
          const voiceType = sanitizeVoice(rawVoice);

          dialogueItems.push({
            id: `${sceneIdx}_0`,
            sceneIndex: sceneIdx,
            charIndex: 0,
            text: dialogueShot.lipSyncText || '',
            voiceType,
          });
        }
      } else if (!hasDialogueScenes) {
        if (!scene.characters) continue;
        for (let charIdx = 0; charIdx < scene.characters.length; charIdx++) {
          const char = scene.characters[charIdx];
          if (!char.dialogue) continue;
          const charProfile = project.characterLibrary.find(c => c.name === char.name);
          const rawVoice = charProfile?.voice?.voiceType || process.env.VOLCENGINE_TTS_DEFAULT_VOICE || 'zh_male_shaonianzixin_moon_bigtts';
          const voiceType = sanitizeVoice(rawVoice);

          dialogueItems.push({
            id: `${sceneIdx}_${charIdx}`,
            sceneIndex: sceneIdx,
            charIndex: charIdx,
            text: char.dialogue,
            voiceType,
          });
        }
      }
    }

    const characterAudioMap = new Map<string, { path: string; duration: number }>();
    if (dialogueItems.length > 0) {
      const ttsResponse = await batchSynthesize(
        dialogueItems.map(item => ({
          id: item.id,
          text: item.text,
          voiceType: item.voiceType,
        })),
        projectId
      );

      if (!ttsResponse.success) {
        chapter.error = {
          step: 'generateAudio',
          message: 'Character TTS failed: ' + (ttsResponse.error || 'Unknown error'),
          timestamp: new Date(),
        };
        return { success: false, error: ttsResponse.error || 'Character TTS failed' };
      }

      if (ttsResponse.data) {
        for (const [key, ttsResult] of Object.entries(ttsResponse.data)) {
          if (ttsResult.filePath && ttsResult.duration) {
            characterAudioMap.set(key, {
              path: ttsResult.filePath,
              duration: ttsResult.duration,
            });
          }
        }
      }
    }

    // 3. 初始化场景音频数据
    for (const scene of chapter.scenes) {
      if (!scene.audio) {
        scene.audio = { narrationRange: [0, 0], characterPieces: [], bufferTime: 0 };
      } else {
        scene.audio.characterPieces = [];
        scene.audio.narrationRange = [0, 0];
        scene.audio.bufferTime = 0;
      }
    }

    // 4. 将时间戳应用到场景
    for (const ts of sceneTimestamps) {
      const scene = chapter.scenes[ts.sceneIndex];
      if (scene) {
        scene.audio.narrationRange = [ts.start, ts.end];
      }
    }

    // 5. 计算时间轴
    if (hasDialogueScenes) {
      let globalTime = 0;
      for (let sceneIdx = 0; sceneIdx < chapter.scenes.length; sceneIdx++) {
        const scene = chapter.scenes[sceneIdx];
        let duration = 0;
        const audioKey = `${sceneIdx}_0`;
        const audioData = characterAudioMap.get(audioKey);
        const dialogueShot = scene.shots?.find(shot => shot.type === 'speaker' && shot.lipSyncText);

        if (audioData && dialogueShot) {
          duration = audioData.duration;
          scene.audio = {
            narrationRange: undefined,
            characterPieces: [{
              name: dialogueShot.characterNames?.[0] || '',
              path: audioData.path,
              duration: audioData.duration,
              startTime: 0,
              endTime: audioData.duration,
            }],
            bufferTime: 0,
          };
          scene.timeline = {
            audioStart: 0,
            audioEnd: duration,
            duration: duration,
            finalStart: globalTime,
            finalEnd: globalTime + duration,
          };
        } else {
          const narrationEnd = scene.audio.narrationRange?.[1] ?? 0;
          const narrationStart = scene.audio.narrationRange?.[0] ?? 0;
          duration = narrationEnd - narrationStart;
          const finalDur = duration > 0 ? duration : 2000;

          scene.timeline = {
            audioStart: narrationStart,
            audioEnd: narrationEnd,
            duration: finalDur,
            finalStart: globalTime,
            finalEnd: globalTime + finalDur,
          };
          duration = finalDur;
        }

        if (scene.shots && scene.shots.length > 0) {
          // v8.2.0: 使用 scene.totalDuration 和 shot.durationWeight 重新计算时长
          const sceneTotalDuration = scene.totalDuration || duration;

          // 计算所有 shots 的权重总和
          const totalWeight = scene.shots.reduce((sum, s) => sum + getShotWeight(s), 0);

          if (totalWeight > 0) {
            // 按权重分配 scene 总时长到各 shot
            scene.shots.forEach(s => {
              const weight = getShotWeight(s);
              s.actualDuration = Math.round(sceneTotalDuration * (weight / totalWeight));
            });
          } else {
            // 降级处理：平均分配
            const avgDuration = Math.round(sceneTotalDuration / scene.shots.length);
            scene.shots.forEach(s => {
              s.actualDuration = avgDuration;
            });
          }
        }
        globalTime += duration;
      }
    } else {
      for (const [key, audioData] of Array.from(characterAudioMap)) {
        const [sceneIdx, charIdx] = key.split('_').map(Number);
        const scene = chapter.scenes[sceneIdx];
        if (scene && scene.characters?.[charIdx]) {
          const character = scene.characters[charIdx];
          const narrationEnd = scene.audio?.narrationRange?.[1] ?? 0;
          scene.audio.characterPieces.push({
            name: character.name,
            path: audioData.path,
            duration: audioData.duration,
            startTime: narrationEnd,
            endTime: narrationEnd + audioData.duration,
          });

          const sceneTotalDuration = narrationEnd + audioData.duration;
          if (scene.shots && scene.shots.length > 0) {
            // v8.2.0: 使用 scene.totalDuration 和 shot.durationWeight 重新计算时长
            const finalTotalDuration = scene.totalDuration || sceneTotalDuration;

            // 计算所有 shots 的权重总和
            const totalWeight = scene.shots.reduce((sum, s) => sum + getShotWeight(s), 0);

            if (totalWeight > 0) {
              // 按权重分配 scene 总时长到各 shot
              scene.shots.forEach(s => {
                const weight = getShotWeight(s);
                s.actualDuration = Math.round(finalTotalDuration * (weight / totalWeight));
              });
            } else {
              // 降级处理：平均分配
              const avgDuration = Math.round(sceneTotalDuration / scene.shots.length);
              scene.shots.forEach(s => {
                s.actualDuration = avgDuration;
              });
            }
          }
        }
      }
    }

    chapter.audio = { ...chapter.audio, narrationPath, duration: narrationDuration };
    await saveProject(project);

    await generateAudioEffects(projectId, chapterId);

    return {
      success: true,
      data: {
        narrationPath,
        narrationDuration,
        sceneTimestamps,
        characterAudioCount: characterAudioMap.size,
      },
    };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : String(error) };
  }
}

export async function regenerateAudio(projectId: string, chapterId: string): Promise<StepResult<AudioStepData>> {
  return await generateAudio(projectId, chapterId);
}
