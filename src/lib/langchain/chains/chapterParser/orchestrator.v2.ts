/**
 * Orchestrator v2 - 重构版编排器
 *
 * 两阶段流水线：
 * Stage 1: Text Understanding Layer - 文本理解层（Agent 0+1+1.5 合并）
 * Stage 2: Visual Translation Layer - 视觉转换层（Agent 2+3 合并）
 *
 * 优势：
 * 1. LLM 调用从 4 次 → 2 次（-50%）
 * 2. Stage 1 结果可缓存，复用于多集
 * 3. 清晰的层级边界（实体→剧本→调度→镜头→提示词）
 * 4. 保持向后兼容（输出 ParsedChapter 格式）
 */

import type { Character, Environment, ParsedChapter, Scene, SceneShot } from './types';
import type { ChapterIR } from './types.ir';
import { textUnderstanding } from './1-textUnderstanding';
import { visualTranslation } from './2-visualTranslation';
import { generateEnvAliases, ENV_CHANGE_VERBS, matchEnvInLine } from './environmentMatcher';

/**
 * 基于场景上下文匹配环境（从 orchestrator.ts 复制）
 */
function matchEnvironment(
  sceneIndex: number,
  environments: Environment[],
  copywriting: string[]
): Environment {
  if (environments.length === 0) {
    return { name: '默认环境', description: '' } as Environment;
  }

  const envAliasesMap = Object.fromEntries(
    environments.map(env => [env.name, generateEnvAliases(env.name)])
  );

  const candidates: Array<{ env: Environment; score: number; matchedAlias?: string }> = [];
  const maxBacktrack = Math.min(10, sceneIndex + 1);
  let foundEnvChange = false;

  for (let i = 0; i < maxBacktrack && !foundEnvChange; i++) {
    const idx = sceneIndex - i;
    const line = copywriting[idx];
    if (!line) continue;

    if (ENV_CHANGE_VERBS.some(v => line.includes(v))) {
      foundEnvChange = true;
    }

    const lineMatches = matchEnvInLine(line, environments, envAliasesMap);

    for (const match of lineMatches) {
      const decayedScore = Math.max(1, match.score - i * 5);
      const existing = candidates.find(c => c.env.name === match.envName);
      if (existing) {
        existing.score = Math.max(existing.score, decayedScore);
      } else {
        const env = environments.find(e => e.name === match.envName)!;
        candidates.push({ env, score: decayedScore, matchedAlias: match.matchedAlias });
      }
    }

    if (foundEnvChange) break;
  }

  if (candidates.length > 0) {
    candidates.sort((a, b) => b.score - a.score);
    return candidates[0].env;
  }

  return environments[0];
}

// ==================== 输入类型 ====================

export interface ChapterParserV2Input {
  novelContent: string;
  characterLibrary?: string;      // 已有角色库（格式："角色名：描述\n..."）
  environmentLibrary?: string;    // 已有环境库（格式："环境名：描述\n..."）
  artStyle?: string;
  existingCharacters?: Character[];
  existingEnvironments?: Environment[];
  onProgress?: (msg: string) => void;
}

// ==================== 主流程 ====================

/**
 * V2 两阶段解析流程
 *
 * @param input - 输入参数
 * @returns ChapterIR（完整的中间表示）
 */
export async function parseChapterV2(
  input: ChapterParserV2Input
): Promise<ChapterIR> {
  const fs = require('fs');
  const path = require('path');
  const logFile = path.join(process.cwd(), 'parse-orchestrator-v2.log');
  const ts = new Date().toISOString();

  fs.appendFileSync(logFile, `[${ts}] [parseChapterV2] Starting...\n`);

  const {
    novelContent,
    characterLibrary,
    environmentLibrary,
    artStyle = '国漫风',
    existingCharacters = [],
    existingEnvironments = [],
    onProgress,
  } = input;

  onProgress?.('任务初始化完成，正在进行文本理解层解析（元素提取 + 文案 + 情绪）...');

  fs.appendFileSync(logFile, `[${ts}] [parseChapterV2] novelContent length: ${novelContent?.length || 0}\n`);

  // ==================== 空输入处理 ====================
  const trimmedContent = (novelContent || '').trim();
  if (!trimmedContent || trimmedContent.length < 10) {
    fs.appendFileSync(logFile, `[${ts}] [parseChapterV2] Empty or too short input, returning warning result\n`);
    onProgress?.('输入内容为空或过短，返回提示信息');

    const warningMessage = '输入内容为空或过短（至少需要 10 个字符），请提供更多小说原文以便生成有效的分镜内容。';

    const emptyIR: ChapterIR = {
      title: '',
      summary: warningMessage,
      entities: {
        characters: [],
        environments: [],
      },
      script: {
        lines: [
          {
            index: 0,
            type: 'narration',
            text: warningMessage,
            emotion: {
              type: 'calm',
              intensity: 0,
              pace: 'normal',
              ttsSpeed: 1.0,
              motionIntensity: 'low',
              reason: '输入过短提示',
            },
          },
        ],
        overallMood: 'calm',
        climax: undefined,
      },
      blocking: {
        units: [],
      },
      cinematography: {
        units: [],
        bgmPrompt: '',
      },
      prompts: {
        units: [],
      },
      artStyle,
    };

    return emptyIR;
  }

  // ==================== Stage 1: 文本理解层 ====================
  fs.appendFileSync(logFile, `[${ts}] [parseChapterV2] Calling Stage 1 (textUnderstanding)...\n`);

  const stage1Result = await textUnderstanding(
    novelContent,
    characterLibrary,
    environmentLibrary
  );

  fs.appendFileSync(logFile, `[${ts}] [parseChapterV2] Stage 1 completed: ${stage1Result.entities.characters.length} characters, ${stage1Result.entities.environments.length} environments, ${stage1Result.script.lines.length} lines\n`);
  onProgress?.(`文本理解完成：共 ${stage1Result.script.lines.length} 句文案。正在进行视觉转换层（导演分镜 + 提示词）...`);

  // 合并新旧角色/环境
  const allCharacters: Character[] = [...existingCharacters];
  for (const c of stage1Result.entities.characters) {
    if (!allCharacters.some(ext => ext.name === c.name)) {
      allCharacters.push(c);
    }
  }

  const allEnvironments: Environment[] = [...existingEnvironments];
  for (const e of stage1Result.entities.environments) {
    if (!allEnvironments.some(ext => ext.name === e.name)) {
      allEnvironments.push(e);
    }
  }

  // ==================== Stage 2: 视觉转换层 ====================
  fs.appendFileSync(logFile, `[${ts}] [parseChapterV2] Calling Stage 2 (visualTranslation)...\n`);

  const stage2Result = await visualTranslation(
    stage1Result.entities,
    stage1Result.script,
    artStyle
  );

  fs.appendFileSync(logFile, `[${ts}] [parseChapterV2] Stage 2 completed: ${stage2Result.blocking.units.length} blocking units, ${stage2Result.cinematography.units.reduce((sum, u) => sum + u.shots.length, 0)} shots\n`);
  onProgress?.(`视觉转换完成：共 ${stage2Result.cinematography.units.length} 个分镜单元。正在整合数据...`);

  // ==================== 构建完整的 ChapterIR ====================
  const chapterIR: ChapterIR = {
    title: '',
    summary: '',
    entities: {
      characters: allCharacters,
      environments: allEnvironments,
    },
    script: stage1Result.script,
    blocking: stage2Result.blocking,
    cinematography: stage2Result.cinematography,
    prompts: stage2Result.prompts,
    artStyle,
  };

  fs.appendFileSync(logFile, `[${ts}] [parseChapterV2] ChapterIR built successfully\n`);
  onProgress?.('数据整合完成！');

  return chapterIR;
}

// ==================== IR → ParsedChapter 转换 ====================

/**
 * 将 ChapterIR 转换为 ParsedChapter 格式（保持向后兼容）
 *
 * @param ir - ChapterIR
 * @returns ParsedChapter
 */
export function irToParsedChapter(ir: ChapterIR): ParsedChapter {
  const scenes: Scene[] = [];

  // 运镜类型映射（IR → ParsedChapter）
  const motionTypeMap: Record<string, SceneShot['motionType']> = {
    'static': 'static',
    'push_in': 'zoom_in',
    'pull_out': 'zoom_out',
    'pan_left': 'pan_left',
    'pan_right': 'pan_right',
    'tilt_up': 'dynamic',
    'tilt_down': 'dynamic',
    'zoom_in': 'zoom_in',
    'zoom_out': 'zoom_out',
    'dolly_in': 'zoom_in',
    'dolly_out': 'zoom_out',
    'shake': 'dynamic',
    'dynamic': 'dynamic',
  };

  // 遍历 Cinematography Units
  ir.cinematography.units.forEach((cu, unitIndex) => {
    // 找到对应的 Blocking Unit
    const blockingUnit = ir.blocking.units.find(bu => bu.id === cu.blockingUnitId);
    if (!blockingUnit) {
      console.warn(`[irToParsedChapter] Missing blocking unit for cinematography unit ${cu.blockingUnitId}`);
      return;
    }

    // 找到对应的 Prompt Unit
    const promptUnit = ir.prompts?.units.find(pu => pu.cinematographyUnitId === cu.id);

    // 从 Script Lines 提取关联的文案
    const scriptLines = blockingUnit.scriptLineIndices
      .map(idx => ir.script.lines[idx])
      .filter(Boolean);

    // 判断场景类型
    const firstLine = scriptLines[0];
    const isDialogue = firstLine?.type === 'dialogue' && firstLine?.speaker;
    const sceneType: Scene['sceneType'] = isDialogue ? 'dialogue' : 'monologue';

    // 构建 Shots
    const shots: SceneShot[] = cu.shots.map((shot, shotIndex) => {
      const shotPrompt = promptUnit?.shots.find(s => s.shotIndex === shot.shotIndex);

      return {
        shotIndex,
        type: shot.type,
        characterNames: shot.characterNames,
        environmentName: shot.environmentName || blockingUnit.spatialLayout.environmentName,
        characterState: shot.characterState,
        visual: {
          prompt: shotPrompt?.prompt || shot.visual.description,
          videoPrompt: shotPrompt?.videoPrompt || shot.visual.description,
          motionType: motionTypeMap[shot.motion] || 'static',
          pov: shot.visual.pov,
        },
        motionType: motionTypeMap[shot.motion] || 'static',
        estimatedDuration: shot.estimatedDuration || 2000,
        actualDuration: (shot as any).actualDuration,
        lipSyncText: shot.lipSyncText ?? undefined,
        soundEffect: shot.soundEffect ?? undefined,
      };
    });

    // 构建 narration
    const narrationText = scriptLines.map(l => l.text).join(' ');
    const narrationPov = shots[0]?.visual?.pov === 'first_person' ? 'first_person' : 'third_person' as const;

    // 匹配环境
    const matchedEnv = matchEnvironment(
      unitIndex,
      ir.entities.environments.map(e => ({ name: e.name, description: e.description, environmentPrompt: e.environmentPrompt || '' })),
      ir.script.lines.map(l => l.text)
    );

    // 构建 Scene
    const scene: Scene = {
      sceneNumber: unitIndex + 1,
      sceneType,
      spatialLayout: blockingUnit.spatialLayout.description,
      narration: {
        text: narrationText,
        pov: narrationPov,
        estimatedDuration: cu.totalDuration,
      },
      shots,
      characters: scriptLines
        .flatMap(l => l.speaker ? [{ name: l.speaker, dialogue: l.text }] : [])
        .filter((v, i, a) => a.findIndex(x => x.name === v.name) === i),
      environment: matchedEnv,
      soundEffects: shots.flatMap(s => s.soundEffect ? [s.soundEffect] : []),
      mood: firstLine?.emotion?.type,
      emotionIntensity: firstLine?.emotion?.intensity,
    };

    scenes.push(scene);
  });

  return {
    title: ir.title || '',
    summary: ir.summary || '',
    characters: ir.entities.characters,
    environments: ir.entities.environments,
    scenes,
    overallMood: ir.script.overallMood,
    climax: ir.script.climax ? {
      startScene: ir.script.climax.startIndex + 1,
      endScene: ir.script.climax.endIndex + 1,
    } : undefined,
    bgmPrompt: ir.cinematography.bgmPrompt,
  };
}

// ==================== 导出 ====================

export type { ChapterIR } from './types.ir';
export { parseChapterSteps } from './orchestrator';
export { mergeStepsToParsedChapter } from './orchestrator';
