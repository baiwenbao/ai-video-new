import { execFFmpeg, execFFprobe } from '@/lib/utils/ffmpegExec';
import { validateFilePath } from '@/lib/utils/ffmpegExec';
import path from 'path';

/**
 * 计算音频总时长（秒）
 */
async function getAudioDuration(
  narrationPath?: string,
  characterAudioPaths?: { path: string; startMs: number; endMs: number }[],
  sfxAudioPaths?: { path: string; startMs: number; endMs: number }[],
  narrationTrimStart: number = 0,
  narrationTrimDuration?: number
): Promise<number> {
  let totalDuration = 0;

  if (narrationPath) {
    const info = await execFFprobe([
      '-v', 'quiet',
      '-show_entries', 'format=duration',
      '-of', 'default=noprint_wrappers=1:nokey=1',
      narrationPath
    ]);
    const rawDuration = parseFloat(info.stdout) || 0;

    let narrationDuration: number;
    if (narrationTrimDuration && narrationTrimDuration > 0) {
      narrationDuration = narrationTrimDuration / 1000;
    } else if (narrationTrimStart > 0) {
      narrationDuration = Math.max(0, rawDuration - (narrationTrimStart / 1000));
    } else {
      narrationDuration = rawDuration;
    }
    totalDuration = Math.max(totalDuration, narrationDuration);
  }

  if (characterAudioPaths && characterAudioPaths.length > 0) {
    const maxEnd = Math.max(
      0,
      ...characterAudioPaths.map(c => Math.max(0, c.endMs))
    );
    totalDuration = Math.max(totalDuration, maxEnd / 1000);
  }

  if (sfxAudioPaths && sfxAudioPaths.length > 0) {
    const maxSfxEnd = Math.max(
      0,
      ...sfxAudioPaths.map(s => Math.max(0, s.endMs))
    );
    totalDuration = Math.max(totalDuration, maxSfxEnd / 1000);
  }

  return totalDuration;
}

/**
 * 场景合成 - 将视频和音频合成
 *
 * 音频播放时序：
 * 1. 旁白先播放 (0 → narrationEnd)
 * 2. 角色音在指定时间播放（相对于裁剪后的旁白开始时间）
 *
 * v7.2.0 优化：
 * - 支持对话分镜的特殊处理
 * - 对话分镜：只播放角色音，无旁白
 *
 * @param input.videoPath - 视频文件路径
 * @param input.narrationPath - 旁白音频路径
 * @param input.characterAudioPaths - 角色音频数组（startMs/endMs 已相对于裁剪后的旁白）
 * @param input.outputPath - 输出文件路径
 * @param input.duration - 目标视频时长（毫秒），用于裁剪视频
 * @param input.narrationTrimStart - 旁白裁剪起始时间（毫秒）
 * @param input.narrationTrimDuration - 旁白裁剪后的时长（毫秒）
 * @param input.isDialogueScene - v7.2.0 新增：是否为对话分镜
 * @param input.dialogueScene - v7.2.0 新增：对话分镜详情
 * @param options.narrationVolume - 旁白音量
 * @param options.characterVolume - 角色音量
 * @param options.timeout - 超时时间（毫秒）
 */
export async function composeScene(
  input: {
    videoPath: string;
    narrationPath?: string;
    characterAudioPaths?: { path: string; startMs: number; endMs: number }[];
    sfxAudioPaths?: { path: string; startMs: number; endMs: number }[];
    outputPath: string;
    duration?: number;
    narrationTrimStart?: number;
    narrationTrimDuration?: number;
    // v7.2.0 新增：对话分镜专用字段
    isDialogueScene?: boolean;
    dialogueScene?: {
      characterName: string;
      expression: string;
    };
  },
  options: {
    narrationVolume?: number;
    characterVolume?: number;
    timeout?: number;
  } = {}
): Promise<void> {
  const {
    videoPath,
    narrationPath,
    characterAudioPaths = [],
    sfxAudioPaths = [],
    outputPath,
    duration: targetDurationFromInput,
    narrationTrimStart = 0,
    narrationTrimDuration,
    isDialogueScene = false,
    dialogueScene,
  } = input;
  const {
    narrationVolume = 1.0,
    characterVolume = 0.8,
    timeout = 300000,
  } = options;

  const absVideoPath = path.resolve(videoPath);
  const absOutputPath = path.resolve(outputPath);
  const absNarrationPath = narrationPath ? path.resolve(narrationPath) : undefined;
  const absCharacterPaths = characterAudioPaths?.map(c => ({
    ...c,
    path: path.resolve(c.path),
  }));
  const absSfxPaths = sfxAudioPaths?.map(s => ({
    ...s,
    path: path.resolve(s.path),
  }));

  validateFilePath(absVideoPath);
  validateFilePath(absOutputPath);

  const args: string[] = ['-y'];
  const filterParts: string[] = [];
  let audioInputIndex = 1;

  args.push('-i', absVideoPath);

  let targetDuration = 0;

  if (targetDurationFromInput && targetDurationFromInput > 0) {
    const inputDurationSec = targetDurationFromInput / 1000;
    const audioDuration = await getAudioDuration(absNarrationPath, absCharacterPaths, absSfxPaths, narrationTrimStart, narrationTrimDuration);
    targetDuration = Math.max(inputDurationSec, audioDuration);
  } else if (absNarrationPath || (absCharacterPaths && absCharacterPaths.length > 0) || (absSfxPaths && absSfxPaths.length > 0)) {
    targetDuration = await getAudioDuration(absNarrationPath, absCharacterPaths, absSfxPaths, narrationTrimStart, narrationTrimDuration);
  }

  // v7.2.0: 对话分镜日志
  if (isDialogueScene) {
    console.log('[composeScene] dialogue scene:', {
      character: dialogueScene?.characterName,
      expression: dialogueScene?.expression,
      characterAudioCount: characterAudioPaths.length,
      hasNarration: !!narrationPath,
      targetDuration,
    });
  }

  // 处理旁白音频（对话分镜无旁白）
  if (absNarrationPath && !isDialogueScene) {
    validateFilePath(absNarrationPath);
    args.push('-i', absNarrationPath);

    if (narrationTrimStart > 0) {
      const trimStartSec = narrationTrimStart / 1000;
      if (narrationTrimDuration && narrationTrimDuration > 0) {
        const trimDurationSec = narrationTrimDuration / 1000;
        filterParts.push(`[${audioInputIndex}:a]atrim=start=${trimStartSec}:duration=${trimDurationSec},asetpts=PTS-STARTPTS,volume=${narrationVolume}[narration]`);
      } else {
        filterParts.push(`[${audioInputIndex}:a]atrim=start=${trimStartSec},asetpts=PTS-STARTPTS,volume=${narrationVolume}[narration]`);
      }
    } else {
      filterParts.push(`[${audioInputIndex}:a]volume=${narrationVolume}[narration]`);
    }

    audioInputIndex++;
  }

  // 处理角色音频
  absCharacterPaths.forEach((charAudio, idx) => {
    validateFilePath(charAudio.path);
    args.push('-i', charAudio.path);

    // v7.2.0: 对话分镜的角色音从 0 开始播放
    const delayMs = isDialogueScene ? 0 : Math.max(0, Math.floor(charAudio.startMs));

    filterParts.push(
      `[${audioInputIndex}:a]adelay=${delayMs}|${delayMs},volume=${characterVolume}[char${idx}]`
    );
    audioInputIndex++;
  });

  // 处理音效 (SFX)
  absSfxPaths.forEach((sfxAudio, idx) => {
    validateFilePath(sfxAudio.path);
    args.push('-i', sfxAudio.path);

    // SFX音量默认跟随characterVolume，可根据需要调整
    const sfxVolume = characterVolume;
    const startMs = Math.max(0, Math.floor(sfxAudio.startMs));

    filterParts.push(
      `[${audioInputIndex}:a]adelay=${startMs}|${startMs},volume=${sfxVolume}[sfx${idx}]`
    );
    audioInputIndex++;
  });

  if (filterParts.length > 0) {
    const audioInputsArray: string[] = [];
    if (narrationPath && !isDialogueScene) audioInputsArray.push('[narration]');
    characterAudioPaths.forEach((_, i) => audioInputsArray.push(`[char${i}]`));
    sfxAudioPaths.forEach((_, i) => audioInputsArray.push(`[sfx${i}]`));

    const audioInputs = audioInputsArray.join('');
    const mixInputs = audioInputsArray.length;

    const totalVolume = Math.sqrt(
      narrationVolume * narrationVolume +
      characterAudioPaths.length * characterVolume * characterVolume +
      sfxAudioPaths.length * characterVolume * characterVolume
    );
    const normalizeFactor = totalVolume > 1.0 ? 1.0 / totalVolume : 1.0;

    filterParts.push(
      `${audioInputs}amix=inputs=${mixInputs}:duration=longest:dropout_transition=2:normalize=false,volume=${normalizeFactor}[aout]`
    );

    let audioLabel = '[aout]';
    if (targetDuration > 0) {
      filterParts.push(`[aout]apad=whole_dur=${targetDuration}[aout_padded]`);
      audioLabel = '[aout_padded]';
    }

    const filterComplex = filterParts.join(';');
    args.push(
      '-filter_complex', filterComplex,
      '-map', '0:v',
      '-map', audioLabel,
      '-c:v', 'copy',
      '-c:a', 'aac',
      '-b:a', '192k'
    );
    if (targetDuration > 0) {
      args.push('-t', String(targetDuration));
    }
    args.push(absOutputPath);
  } else {
    args.push('-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k');
    if (targetDuration > 0) {
      args.push('-t', String(targetDuration));
    }
    args.push(absOutputPath);
  }

  await execFFmpeg(args, { timeout });
}
