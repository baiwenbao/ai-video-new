import { writeFile } from 'fs/promises';
import path from 'path';
import { execFFmpeg, validateFilePath } from './ffmpegExec';

export interface CompositionInput {
  videoPath: string;
  narrationPath: string;
  characterAudioPaths: string[];
  outputPath: string;
  duration: number;
}

export async function composeScene(input: CompositionInput): Promise<void> {
  const { videoPath, narrationPath, characterAudioPaths, outputPath } = input;
  
  validateFilePath(videoPath);
  validateFilePath(narrationPath);
  validateFilePath(outputPath);
  characterAudioPaths.forEach(validateFilePath);
  
  const args: string[] = ['-y'];
  
  if (characterAudioPaths.length > 0) {
    const filterInputs = characterAudioPaths.map((_, i) => `[${i + 2}:a]`).join('');
    const filter = `[0:a]${filterInputs}amix=inputs=${characterAudioPaths.length + 1}:duration=first[aout]`;
    
    args.push(
      '-i', videoPath,
      '-i', narrationPath,
      ...characterAudioPaths.flatMap(p => ['-i', p]),
      '-filter_complex', filter,
      '-map', '0:v',
      '-map', '[aout]',
      '-c:v', 'copy',
      '-c:a', 'aac',
      outputPath
    );
  } else {
    args.push(
      '-i', videoPath,
      '-i', narrationPath,
      '-c:v', 'copy',
      '-c:a', 'aac',
      outputPath
    );
  }
  
  await execFFmpeg(args);
}

export async function concatScenes(
  scenePaths: string[],
  outputPath: string
): Promise<void> {
  scenePaths.forEach(validateFilePath);
  validateFilePath(outputPath);
  
  const listContent = scenePaths.map(p => `file '${p}'`).join('\n');
  const listPath = path.join(path.dirname(outputPath), 'concat_list.txt');
  
  await writeFile(listPath, listContent);
  
  await execFFmpeg([
    '-y',
    '-f', 'concat',
    '-safe', '0',
    '-i', listPath,
    '-c', 'copy',
    outputPath
  ]);
}

export async function extractNarrationSlice(
  fullAudioPath: string,
  startMs: number,
  endMs: number,
  outputPath: string
): Promise<void> {
  validateFilePath(fullAudioPath);
  validateFilePath(outputPath);
  
  const startSec = startMs / 1000;
  const durationSec = (endMs - startMs) / 1000;
  
  await execFFmpeg([
    '-y',
    '-i', fullAudioPath,
    '-ss', String(startSec),
    '-t', String(durationSec),
    '-c', 'copy',
    outputPath
  ]);
}

export async function createFinalVideo(
  inputs: {
    videoPath: string;
    narrationPath: string;
    characterPaths: string[];
  }[],
  outputPath: string
): Promise<void> {
  const sceneOutputs: string[] = [];
  
  for (let i = 0; i < inputs.length; i++) {
    const input = inputs[i];
    const sceneOutput = path.join(path.dirname(outputPath), `scene_${i}.mp4`);
    
    await composeScene({
      videoPath: input.videoPath,
      narrationPath: input.narrationPath,
      characterAudioPaths: input.characterPaths,
      outputPath: sceneOutput,
      duration: 0,
    });
    
    sceneOutputs.push(sceneOutput);
  }
  
  await concatScenes(sceneOutputs, outputPath);
}
