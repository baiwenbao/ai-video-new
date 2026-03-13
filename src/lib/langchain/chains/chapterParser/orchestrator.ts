/**
 * 4 个 Agent 分工编排器（增强版 - 含情绪分析 + shots 结构）
 *
 * 流程：
 * Agent 0（元素提取）：小说 → 角色 + 环境
 * Agent 1（文案）：小说 → 分句文案（保持原文视角）
 * Agent 1.5（情绪分析）：文案 → 情绪标签 + 节奏控制
 * Agent 2（导演）：文案 + 情绪 → 分镜 + shots（含反应镜头）
 * Agent 3（画面）：分镜 → AI 绘画提示词（使用角色库）
 *
 * v8.0.0 核心改动：
 * - 1 Scene = N shots（层级结构）
 * - 反应镜头在说话过程中插入（同步）
 * - 保持嵌套结构（不再扁平化）
 *
 * 导出函数：
 * - parseChapterSteps: 主流程（4 个 Agent）
 * - mergeStepsToParsedChapter: 合并结果为 ParsedChapter（保持嵌套）
 */

import { mergedElementsCopywriting, type ElementsExtraction, type Character, type Environment } from './0_1-mergedElementsCopywriting';
import { type CopywritingResult } from './0_1-mergedElementsCopywriting';
import { analyzeEmotions, type EmotionAnalysisOutput } from './1_5-emotionAnalysis';

import { generateDirectorScript, type DirectorScript } from './2-director';
import { generateImagePrompts, type ImagePromptsOutput } from './3-imagePrompt';
import type { ParsedChapter, Scene, SceneShot } from './types';
import { generateEnvAliases, ENV_CHANGE_VERBS, matchEnvInLine } from './environmentMatcher';
import { estimateDuration } from './utils';

// ==================== 输入类型 ====================

export interface ChapterParserInput {
  novelContent: string;
  characterLibrary?: string;      // 已有角色库（格式："角色名：描述\n..."）
  environmentLibrary?: string;    // 已有环境库（格式："环境名：描述\n..."）
  artStyle?: string;
  existingCharacters?: Character[];
  existingEnvironments?: Environment[];
  onProgress?: (msg: string) => void;
}

// ==================== 中间结果类型 ====================

/**
 * 五步解析结果（增强版 - 含情绪分析）
 */
export interface ParserStepResult {
  step0_elements: ElementsExtraction;
  step1_copywriting: CopywritingResult;
  step1_5_emotion: EmotionAnalysisOutput;  // 新增情绪分析
  step2_director: DirectorScript;
  step3_imagePrompts: ImagePromptsOutput;
  allCharacters: Character[];              // 全量角色库（旧+新）
  allEnvironments: Environment[];          // 全量环境库（旧+新）
}

// ==================== 工具函数 ====================

/**
 * 精确匹配角色名
 * 注意：中文环境下 \b 词边界无效（仅适用于 ASCII），改用 includes
 */
function matchCharacters(line: string, characters: Character[]): Character[] {
  return characters.filter(c => c.name && line.includes(c.name));
}

/**
 * 基于场景上下文匹配环境
 *
 * 策略：
 * 1. 从当前场景向前回溯（最多 10 句），查找环境引用
 * 2. 使用评分机制：完整匹配 > 别名匹配 > 关键词匹配
 * 3. 检测到环境变化动词时停止回溯
 * 4. 返回评分最高的环境
 *
 * @param sceneIndex 当前场景索引
 * @param environments 环境列表
 * @param copywriting 文案数组（用于回溯）
 * @returns 匹配的环境
 */
export function matchEnvironment(
  sceneIndex: number,
  environments: Environment[],
  copywriting: string[]
): Environment {
  if (environments.length === 0) {
    return { name: '默认环境', description: '', environmentPrompt: '' };
  }

  // 预计算环境别称映射表
  const envAliasesMap = Object.fromEntries(
    environments.map(env => [env.name, generateEnvAliases(env.name)])
  );

  const candidates: Array<{ env: Environment; score: number; matchedAlias?: string }> = [];

  // 从当前场景向前回溯（最多 10 句）
  const maxBacktrack = Math.min(10, sceneIndex + 1);
  let foundEnvChange = false;

  for (let i = 0; i < maxBacktrack && !foundEnvChange; i++) {
    const idx = sceneIndex - i;
    const line = copywriting[idx];
    if (!line) continue;

    // 检测环境变化动词（表示场景转换）
    if (ENV_CHANGE_VERBS.some(v => line.includes(v))) {
      foundEnvChange = true;
    }

    // 为每个环境计算匹配评分
    const lineMatches = matchEnvInLine(line, environments, envAliasesMap);

    for (const match of lineMatches) {
      // 应用距离衰减（越远的句子权重越低）
      const decayedScore = Math.max(1, match.score - i * 5);

      const existing = candidates.find(c => c.env.name === match.envName);
      if (existing) {
        existing.score = Math.max(existing.score, decayedScore);
      } else {
        const env = environments.find(e => e.name === match.envName)!;
        candidates.push({ env, score: decayedScore, matchedAlias: match.matchedAlias });
      }
    }

    // 检测到场景转换词时停止回溯
    if (foundEnvChange) break;
  }

  // 返回评分最高的环境
  if (candidates.length > 0) {
    candidates.sort((a, b) => b.score - a.score);
    return candidates[0].env;
  }

  // 默认返回第一个环境
  return environments[0];
}


function formatCharactersForPrompt(characters: Character[]): string {
  if (characters.length === 0) return '暂无角色';
  return characters.map(c => `${c.name}: ${c.description}`).join('\n');
}

/**
 * 将环境数组格式化为 Prompt 字符串
 */
function formatEnvironmentsForPrompt(environments: Environment[]): string {
  if (environments.length === 0) return '暂无环境';
  return environments.map(e => `${e.name}: ${e.description}`).join('\n');
}

/**
 * 将情绪分析结果格式化为导演 Agent 可用的参考字符串
 */
function formatEmotionsForDirector(emotion: EmotionAnalysisOutput): string {
  if (!emotion?.scenes?.length) {
    return '暂无情绪分析数据（导演请根据文案自行判断节奏）';
  }
  const climaxStr = emotion.climax
    ? `，情绪高潮在第 ${emotion.climax.startScene}-${emotion.climax.endScene} 句`
    : '';
  const header = `整体情绪基调：${emotion.overallMood}${climaxStr}`;
  const lines = emotion.scenes.map(s =>
    `第${s.sceneNumber}句「${s.text}」→ ${s.emotion}(强度:${s.intensity ?? '?'}/10) 节奏:${s.pace} 运镜强度:${s.motionIntensity}`
  ).join('\n');
  return `${header}\n\n逐句情绪参考（仅作节奏参考，分镜合并后编号可能不连续）：\n${lines}`;
}

// ==================== 主流程 ====================

/**
 * 六步解析流程（增强版 - 含情绪分析 + 反应镜头）
 *
 * 优点：
 * 1. 每一步职责单一，更容易调试和优化
 * 2. 可以单独重试某一步
 * 3. 中间结果可缓存，减少重复调用
 * 4. 输出格式固定，便于后续处理
 * 5. 角色/环境只提取一次，后续复用
 * 6. 保持原文视角和人称
 * 7. 新增情绪分析，指导配音和动效
 * 8. 新增反应镜头，增强角色互动感
 */
export async function parseChapterSteps(
  input: ChapterParserInput
): Promise<ParserStepResult> {
  const fs = require('fs');
  const path = require('path');
  const logFile = path.join(process.cwd(), 'parse-orchestrator.log');
  const ts = new Date().toISOString();

  fs.appendFileSync(logFile, `[${ts}] [parseChapterSteps] Starting...\n`);

  const { novelContent, characterLibrary, environmentLibrary, artStyle, existingCharacters = [], existingEnvironments = [], onProgress } = input;
  onProgress?.('任务初始化完成，正在进行首轮剧本理解与拆解...');

  fs.appendFileSync(logFile, `[${ts}] [parseChapterSteps] novelContent length: ${novelContent?.length || 0}\n`);
  fs.appendFileSync(logFile, `[${ts}] [parseChapterSteps] characterLibrary length: ${characterLibrary?.length || 0}\n`);
  fs.appendFileSync(logFile, `[${ts}] [parseChapterSteps] environmentLibrary length: ${environmentLibrary?.length || 0}\n`);
  fs.appendFileSync(logFile, `[${ts}] [parseChapterSteps] existingCharacters: ${existingCharacters.length}, existingEnvironments: ${existingEnvironments.length}\n`);
  fs.appendFileSync(logFile, `[${ts}] [parseChapterSteps] artStyle: ${artStyle}\n`);

  // ==================== 调用合并 Agent（Agent 0+1）====================
  // 优化点：合并元素提取和文案分句为 1 次 LLM 调用（减少 33% 调用次数）
  fs.appendFileSync(logFile, `[${ts}] [parseChapterSteps] Calling mergedElementsCopywriting...\n`);

  const mergedResult = await mergedElementsCopywriting(
    novelContent,
    characterLibrary,
    environmentLibrary
  );

  fs.appendFileSync(logFile, `[${ts}] [parseChapterSteps] mergedElementsCopywriting completed: ${mergedResult.elements.characters.length} characters, ${mergedResult.elements.environments.length} environments, ${mergedResult.copywriting.lines.length} lines\n`);
  onProgress?.(`剧本拆解完毕：共萃取 ${mergedResult.copywriting.lines.length} 句短视频核心文案。正在并发调度『情绪分析』与『镜头策划』...`);

  // 解构合并结果
  const step0 = mergedResult.elements;
  const step1 = mergedResult.copywriting;

  // 全量角色和环境库构建（合并新旧）
  const allCharacters = [...existingCharacters];
  for (const c of step0.characters) {
    if (!allCharacters.some(ext => ext.name === c.name)) allCharacters.push(c);
  }

  const allEnvironments = [...existingEnvironments];
  for (const e of step0.environments) {
    if (!allEnvironments.some(ext => ext.name === e.name)) allEnvironments.push(e);
  }

  // ==================== 串行执行：先情绪分析，再将结果传给导演 ====================
  // Agent 1.5 必须先完成，其情绪数据将指导 Agent 2 的分镜节奏和运镜选择
  fs.appendFileSync(logFile, `[${ts}] [parseChapterSteps] 执行 Agent 1.5 (情绪分析)...\n`);
  onProgress?.('正在分析文案情绪节奏，为导演提供情绪指导...');

  const step1_5 = await analyzeEmotions(
    step1.lines,
    formatCharactersForPrompt(allCharacters),
    formatEnvironmentsForPrompt(allEnvironments)
  );

  fs.appendFileSync(logFile, `[${ts}] [parseChapterSteps] 情绪分析完成：整体情绪="${step1_5.overallMood}"\n`);
  onProgress?.(`情绪分析完成（基调：${step1_5.overallMood}），正在进行导演分镜...`);

  // Agent 2: 导演分镜（携带情绪指导数据，串行等待 Agent 1.5 完成后执行）
  fs.appendFileSync(logFile, `[${ts}] [parseChapterSteps] 执行 Agent 2 (导演分镜，含情绪指导)...\n`);
  const step2 = await generateDirectorScript({
    copywriting: step1.copywriting,
    artStyle,
    characters: formatCharactersForPrompt(allCharacters),
    environments: formatEnvironmentsForPrompt(allEnvironments),
    emotionGuide: formatEmotionsForDirector(step1_5),
  });

  fs.appendFileSync(logFile, `[${ts}] [parseChapterSteps] 导演分镜完成：分镜=${step2.scenes.length} 个镜头\n`);
  onProgress?.(`导演分镜完成：共 ${step2.scenes.length} 个分镜。正在生成画面描述...`);

  // Agent 2 已包含 shots 结构（反应镜头在说话过程中插入）

  fs.appendFileSync(logFile, `[${ts}] [parseChapterSteps] Agent 3: 绘画提示词...\n`);
  const step3 = await generateImagePrompts(
    step2,  // 使用 step2 的分镜脚本（已包含 shots）
    artStyle,
    allCharacters.map(c => ({
      name: c.name,
      description: c.description,
      visualTraits: c.visualTraits,
      basePrompt: c.basePrompt,
    }))
  );
  fs.appendFileSync(logFile, `[${ts}] [parseChapterSteps] Agent 3 完成：${step3.prompts.length} 个提示词\n`);
  onProgress?.(`光影级长文本提示词已全部调度生成完毕！正在执行数据管道合并落库策略...`);

  return {
    step0_elements: step0,
    step1_copywriting: step1,
    step1_5_emotion: step1_5,
    step2_director: step2,
    step3_imagePrompts: step3,
    allCharacters,
    allEnvironments,
  };
}

/**
 * 将五步结果转换为 ParsedChapter 格式（保持嵌套结构）
 * 
 * v8.0.0 核心改动：
 * - 1 Director Scene → 1 ParsedChapter Scene（不再扁平化）
 * - Scene.shots 数组包含所有嵌套的镜头
 * - narration 放在 Scene 级别（服务于所有 shots）
 * - dialogueScene 从第一个 speaker shot 提取
 * - 移除运镜连续去重逻辑（Scene 级别不需要）
 */
export function mergeStepsToParsedChapter(
  steps: ParserStepResult
): ParsedChapter {
  const { step1_copywriting, step1_5_emotion, step2_director, step3_imagePrompts, allCharacters, allEnvironments } = steps;

  // 旁白类角色名黑名单（这些不是真正的角色，不应生成 dialogueScene）
  const narratorBlacklist = ['旁白', 'narrator', '叙述者', '解说', '画外音'];
  const isNarratorName = (name: string | null | undefined): boolean =>
    !name || narratorBlacklist.some(n => name.toLowerCase().includes(n));

  // ==================== 场景合并优化：合并同一说话人的连续对话场景 ====================
  // 问题：导演可能将同一说话人的连续台词拆分成多个场景（如"经脉闭塞。"和"万中无一。"）
  // 解决：检测并合并同一说话人的连续对话场景，避免过度拆分
  const mergeConsecutiveDialogueScenes = (scenes: DirectorScript['scenes']) => {
    if (scenes.length <= 1) return scenes;

    const merged: DirectorScript['scenes'] = [];
    let currentGroup: DirectorScript['scenes'] = [];
    let lastSpeaker: string | null = null;

    for (let i = 0; i < scenes.length; i++) {
      const scene = scenes[i];

      // 获取当前场景的说话人（从第一个 speaker shot 提取）
      const firstSpeakerShot = scene.shots?.find(s => s.type === 'speaker');
      const currentSpeaker = firstSpeakerShot?.characterNames?.[0] || null;

      // 判断是否是对话场景
      const isDialogue = scene.sceneType === 'dialogue' && currentSpeaker && !isNarratorName(currentSpeaker);

      if (isDialogue && lastSpeaker && currentSpeaker === lastSpeaker) {
        // 同一说话人的连续对话场景，加入当前组
        currentGroup.push(scene);
      } else {
        // 不同说话人或非对话场景，先处理上一组
        if (currentGroup.length > 0) {
          merged.push(mergeDialogueGroup(currentGroup));
        }
        // 开始新的组
        if (isDialogue) {
          currentGroup = [scene];
        } else {
          merged.push(scene);
          currentGroup = [];
        }
      }

      lastSpeaker = isDialogue ? currentSpeaker : null;
    }

    // 处理最后一组
    if (currentGroup.length > 0) {
      merged.push(mergeDialogueGroup(currentGroup));
    }

    return merged;
  };

  // 合并对话场景组的工具函数
  const mergeDialogueGroup = (group: DirectorScript['scenes']): DirectorScript['scenes'][0] => {
    if (group.length === 1) return group[0];

    // 合并多个场景为一个场景
    const firstScene = group[0];
    const mergedLine = group.map(s => s.line).filter(Boolean).join(' ');

    // 合并 shots 并重新计算 shotIndex（使用全局索引）
    let globalShotIndex = 0;
    const mergedShots = group.flatMap((s, idx) =>
      s.shots.map((shot, shotIdx) => {
        const isShot = idx === 0 && shotIdx === 0; // 是否是第一个场景的第一个 shot
        const result = {
          ...shot,
          shotIndex: globalShotIndex++,
          // 只有第一组的第一个 shot 保留 lipSyncText，后续 shot 转为 listener 或 detail
          lipSyncText: isShot ? shot.lipSyncText : undefined,
          type: isShot ? shot.type :
                shot.type === 'speaker' ? 'listener' : shot.type,
        };
        return result;
      })
    );

    // 重新计算总时长
    const totalDuration = mergedShots.reduce((sum, shot) => sum + (shot.estimatedDuration || 2000), 0);

    return {
      ...firstScene,
      line: mergedLine || firstScene.line,
      shots: mergedShots,
      totalDuration,
      // 合并后只保留第一个场景的 splitInfo
      splitInfo: firstScene.splitInfo,
    };
  };

  // 应用场景合并优化
  const optimizedScenes = mergeConsecutiveDialogueScenes(step2_director.scenes);

  // 转换分镜为 Scene 格式（保持嵌套结构：1 Scene = N Shots）
  const scenes: Scene[] = [];

  // 转换运镜类型（覆盖 Director 所有 12 种运镜输出）
  const motionTypeMap: Record<string, SceneShot['motionType']> = {
    'static': 'static',
    'slow_pan': 'slow_pan',
    'zoom_in': 'zoom_in',
    'zoom_out': 'zoom_out',
    'dynamic': 'dynamic',
    'shake': 'dynamic',
    'push_in': 'zoom_in',
    'pull_out': 'zoom_out',
    'micro_move': 'slow_pan',
    'flicker': 'dynamic',
    'pan_left': 'pan_left',
    'pan_right': 'pan_right',
  };

  optimizedScenes.forEach((directorScene, sceneIndex) => {
    // 查找对应的绘画提示词（按场景号查找）
    const imagePromptScene = step3_imagePrompts.prompts.find(p => p.sceneNumber === directorScene.sceneNumber);

    // 情绪匹配：用文本内容匹配（比 sceneNumber 更可靠）
    // 原因：情绪分析是逐句的（N句→N条），导演是合并式的（N句→更少 Scene），两者编号体系不同
    const emotionScene = (() => {
      const fallback = step1_5_emotion.scenes[Math.min(sceneIndex, step1_5_emotion.scenes.length - 1)];
      if (!directorScene.line) return fallback;
      const dirLine = directorScene.line.trim();
      const textMatch = step1_5_emotion.scenes.find(e => {
        const emoText = (e.text || '').trim();
        if (!emoText) return false;
        return dirLine === emoText || dirLine.includes(emoText) || emoText.includes(dirLine);
      });
      return textMatch ?? fallback;
    })();

    // 匹配全局环境（使用原始文案行，前者包含真实场景名称，导演台词未必包含）
    const matchedEnv = matchEnvironment(
      sceneIndex,
      allEnvironments,
      step1_copywriting.lines
    );

    // 场景类型映射
    const mapSceneType = (type: string, line: string | undefined): Scene['sceneType'] => {
      if (type === 'monologue' || type === 'dialogue') return type;
      if (type === 'narration') return 'monologue';
      if (line && line.trim()) {
        const hasSpeaker = /^([^:]+):(\s*)/.test(line);
        return hasSpeaker ? 'dialogue' : 'monologue';
      }
      return !line ? 'transition' : 'action';
    };

    const determinedSceneType = mapSceneType(directorScene.sceneType as string, directorScene.line ?? undefined);

    const shots: SceneShot[] = [];
    directorScene.shots.forEach((shot, shotIndex) => {
      // ==== 修复幻觉：非对话场景强制清理角色对白关联 ====
      if (determinedSceneType !== 'dialogue') {
        if (shot.type === 'speaker') {
          shot.type = 'environment'; // 强制转为叙事镜头
          shot.characterNames = undefined;
        }
        // 强制清除 lipSyncText 避免不必要的口型同步
        shot.lipSyncText = undefined;
      }

      // 查找 shot 对应的具体生图 Prompt
      const shotPrompt = imagePromptScene?.shots?.find(s => s.shotIndex === shot.shotIndex)
        || imagePromptScene?.shots?.[0];

      // 设置运镜类型
      let finalMotionType: SceneShot['motionType'] = emotionScene?.motionIntensity === 'high'
        ? 'dynamic'
        : (motionTypeMap[shot.motion || 'static'] || 'static');

      // 如果是全景/环境镜头，增加张力
      if (shot.type === 'environment' || shot.visual?.shotType === 'long') {
        if (finalMotionType === 'static') finalMotionType = 'slow_pan';
      }

      // 构建 SceneShot
      const sceneShot: SceneShot = {
        shotIndex,
        type: shot.type ?? 'environment',
        characterNames: shot.characterNames ?? undefined,
        environmentName: shot.environmentName ?? undefined,
        characterState: shot.characterState ?? undefined,
        visual: {
          // 使用中文 prompt
          prompt: shotPrompt?.prompt || shot.visual?.description || `Scene: ${directorScene.line || 'environment detail'}`,
          videoPrompt: shotPrompt?.videoPrompt || shotPrompt?.prompt || shot.visual?.description,
          motionType: finalMotionType,
          pov: shot.visual?.pov, // 传递视角信息用于后续检测
        },
        motionType: finalMotionType,
        estimatedDuration: shot.estimatedDuration || 2000,
        actualDuration: shot.actualDuration,
        lipSyncText: shot.lipSyncText ?? undefined,
        soundEffect: shot.soundEffect ?? undefined,
      };

      shots.push(sceneShot);
    });

    // 从第一个 speaker shot 提取说话人（用于角色判断）
    // 修复幻觉：仅真·对话场景才允许存在 dialogue 关联
    const firstSpeakerShot = determinedSceneType === 'dialogue'
      ? shots.find(s => s.type === 'speaker' && s.lipSyncText && s.characterNames && s.characterNames.length > 0 && !isNarratorName(s.characterNames[0]))
      : undefined;

    // 匹配场景中的角色
    const sceneCharacters = matchCharacters(directorScene.line || '', allCharacters);

    // 构建 Scene（嵌套结构）
    const scene: Scene = {
      sceneNumber: sceneIndex + 1,
      sceneType: determinedSceneType,

      // v8.1.0 新增：传递空间布局信息
      spatialLayout: directorScene.spatialLayout,

      // narration 在 Scene 级别（服务于所有 shots）
      narration: {
        text: directorScene.line || '',
        // POV 检测：从 shot.visual.pov 字段读取
        pov: (() => {
          const shotPov = shots[0]?.visual?.pov;
          if (shotPov === 'first_person' || shotPov === 'first-person' || shotPov === '1st_person') {
            return 'first_person' as const;
          }
          if (shotPov === 'third_person' || shotPov === 'third-person' || shotPov === '3rd_person') {
            return 'third_person' as const;
          }

          // 默认第三人称
          return 'third_person' as const;
        })(),
        // 优化：使用 estimateDuration 函数计算预估时长（基于文案内容和情绪）
        estimatedDuration: (() => {
          const emotion = emotionScene?.emotion || 'neutral';
          const text = directorScene.line || '';
          // 使用工具函数计算，考虑情绪和字数（旁白语速）
          return estimateDuration(text, emotion, 'narration');
        })(),
        actualDuration: shots.some(s => s.actualDuration)
          ? shots.reduce((sum, shot) => sum + (shot.actualDuration || shot.estimatedDuration || 2000), 0)
          : undefined,
      },

      // 嵌套的 shots 数组
      shots,

      // 角色引用 - 整合 matchCharacters 匹配的角色和 firstSpeakerShot 里的角色
      characters: (() => {
        const chars = sceneCharacters.map(c => ({
          name: c.name,
          dialogue: (firstSpeakerShot?.characterNames && firstSpeakerShot.characterNames[0] === c.name) ? firstSpeakerShot.lipSyncText : undefined,
        }));

        // 如果是对话分镜，但匹配函数没抓住说话人，我们必须补充他
        if (determinedSceneType === 'dialogue' && firstSpeakerShot && firstSpeakerShot.characterNames && firstSpeakerShot.characterNames.length > 0) {
          const speakerName = firstSpeakerShot.characterNames[0];
          if (!chars.some(c => c.name === speakerName)) {
            chars.push({
              name: speakerName,
              dialogue: firstSpeakerShot.lipSyncText,
            });
          }
        }
        return chars;
      })(),

      environment: matchedEnv,
      soundEffects: shots.flatMap(s => s.soundEffect ? [s.soundEffect] : []),
      mood: emotionScene?.emotion,
      emotionIntensity: emotionScene?.intensity,
    };

    if (scene.sceneType === 'dialogue') {
      console.log(`[orchestrator] Scene ${scene.sceneNumber} characters:`, JSON.stringify(scene.characters));
    }

    scenes.push(scene);
  });

  return {
    title: '',
    summary: '',
    characters: allCharacters,
    environments: allEnvironments,
    scenes,
    overallMood: step1_5_emotion.overallMood,
    climax: step1_5_emotion.climax ? {
      startScene: step1_5_emotion.climax.startScene,
      endScene: step1_5_emotion.climax.endScene,
    } : undefined,
    bgmPrompt: step2_director.bgmPrompt,
  };
}

