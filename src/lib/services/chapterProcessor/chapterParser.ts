import { getProjectAndChapter, saveProject } from './utils';
import { parseChapter as parseChapterWithAI } from '@/lib/langchain/chains/chapterParser';
import { estimateDuration } from '@/lib/langchain/chains/chapterParser/utils';
import type { ParseStepData, StepResult } from './types';
import type { Scene, SoundEffect, MotionType, CharacterProfile } from '@/types';
import type { SceneEnvironment } from '@/types/domain/sceneEnvironment';
import type { IProject } from '@/lib/db/models/Project';
import type { SceneType } from '@/lib/db/models/Scene';
import { getStylePromptConfig } from '@/lib/services/styleService';
import * as fs from 'fs';
import * as path from 'path';

function logToFile(message: string) {
  const logFile = path.join(process.cwd(), 'parse-chapter.log');
  const timestamp = new Date().toISOString();
  fs.appendFileSync(logFile, `[${timestamp}] ${message}\n`);
  console.log(message);
}

/**
 * 解析章节内容（v7.2.0 支持对话分镜拆分）
 * @param projectId 项目 ID
 * @param chapterId 章节 ID
 * @returns 解析结果，包含场景列表、新角色名和新环境名
 */
export async function parseChapter(
  projectId: string,
  chapterId: string,
  onProgress?: (msg: string) => void
): Promise<StepResult<ParseStepData>> {
  try {
    logToFile(`[parseChapter] Start: projectId=${projectId}, chapterId=${chapterId}`);

    const result = await getProjectAndChapter(projectId, chapterId);
    if (!result) {
      logToFile(`[parseChapter] Project or chapter not found`);
      return { success: false, error: 'Project or chapter not found' };
    }

    const { project, chapter } = result;
    logToFile(`[parseChapter] Found project=${project._id}, chapter order=${chapter.order}`);

    const styleId = project.settings?.artStyle?.styleId;
    const artStyle = styleId ? getStylePromptConfig(styleId) : undefined;

    const characterLibraryStr = project.characterLibrary
      ?.map(c => `${c.name}: ${c.visual?.basePrompt || ''}`)
      .join('\n') || '';

    const environmentLibraryStr = (project as IProject & { sceneEnvironmentLibrary?: SceneEnvironment[] }).sceneEnvironmentLibrary
      ?.map(e => `${e.name} (ID: ${e.id}): ${e.description || ''}`)
      .join('\n') || '';

    logToFile(`[parse] Starting three-step parsing with novelContent length: ${chapter.novelContent?.length || 0}`);
    logToFile(`[parse] characterLibraryStr length: ${characterLibraryStr.length}`);
    logToFile(`[parse] environmentLibraryStr length: ${environmentLibraryStr.length}`);
    logToFile(`[parse] artStyle: ${artStyle?.name}`);

    // 使用三步解析流程
    logToFile(`[parse] Calling parseChapterWithAI...`);

    // map characters
    const existingCharacters = project.characterLibrary.map(c => ({
      name: c.name,
      description: c.visual?.basePrompt || '',
      role: (c.metadata?.type === 'protagonist' ? 'protagonist' :
        c.metadata?.type === 'major' ? 'supporting' : 'minor') as 'protagonist' | 'supporting' | 'minor' | 'antagonist',
      visualTraits: c.visual?.traits,
      basePrompt: c.visual?.basePrompt
    }));

    // map environments
    const existingEnvironments = ((project as IProject & { sceneEnvironmentLibrary?: SceneEnvironment[] }).sceneEnvironmentLibrary || []).map(e => ({
      name: e.name,
      description: e.description || '',
      environmentPrompt: (e as any).environmentPrompt || ''
    }));

    const parsed = await parseChapterWithAI({
      novelContent: chapter.novelContent || '',
      characterLibrary: characterLibraryStr,
      environmentLibrary: environmentLibraryStr,
      artStyle: artStyle?.name,
      existingCharacters,
      existingEnvironments,
      onProgress,
    });
    logToFile(`[parse] parseChapterWithAI completed`);
    onProgress?.(`AI 链式构建完毕，正在重算场景分配并清洗关联数据...`);

    logToFile(`[parse] Parsed data: ${parsed.characters.length} characters, ${parsed.environments.length} environments, ${parsed.scenes.length} scenes`);
    logToFile(`[parse] Characters: ` + parsed.characters.map(c => c.name).join(', '));
    logToFile(`[parse] Environments: ` + parsed.environments.map(e => e.name).join(', '));

    // v7.2.0: 检测是否有对话分镜
    const hasDialogueScenes = parsed.scenes.some(s => (s as any).sceneType === 'dialogue');
    logToFile(`[parse] hasDialogueScenes: ${hasDialogueScenes}`);


    // 验证 motionType 值是否有效
    const validMotionTypes = ['zoom_in', 'zoom_out', 'pan_left', 'pan_right', 'pan_up', 'pan_down', 'static', 'slow_pan', 'dynamic'];

    // 运镜描述映射（与 orchestrator.ts 保持一致，用于生成 shot 级 videoPrompt）
    const motionDescriptions: Record<string, string> = {
      'static': 'static shot, subtle breathing movement',
      'slow_pan': 'slow camera pan, revealing environment details',
      'zoom_in': 'slow zoom in, focusing on subject expression',
      'zoom_out': 'slow zoom out, revealing wider scene',
      'pan_left': 'camera panning left, horizontal reveal',
      'pan_right': 'camera panning right, horizontal reveal',
      'dynamic': 'dynamic camera movement, energetic pacing',
    };

    // Bug 3 修复：提前构建环境名→ID 映射，供 scenes.map 内部使用
    // 注意：existingEnvNames 是可变 Map，后面处理新环境时会继续追加条目
    const existingEnvNames = new Map<string, string>(
      ((project as IProject & { sceneEnvironmentLibrary?: SceneEnvironment[] }).sceneEnvironmentLibrary || [])
        .map((e) => [e.name, e.id] as [string, string])
    );

    const scenes: Scene[] = parsed.scenes.map((s, idx) => {
      const sceneVisual = s.shots?.[0]?.visual;
      const motionType = validMotionTypes.includes(sceneVisual?.motionType || '')
        ? sceneVisual!.motionType
        : 'static';  // 默认值

      // v7.2.0: 先处理分镜类型
      const sceneType: SceneType = ((s as any).sceneType as SceneType) || 'narration';


      // v7.2.0: 处理叙事字段 - LangChain 解析结果的 narration 可能是 string 或对象
      let processedNarration: Scene['narration'];
      // ParsedChapter['narration'] 是字符串或特定结构的对象

      // v8.0.0: 对话分镜不需要 narration 对象，设置为空字符串（向后兼容）或空对象
      if (sceneType === 'dialogue') {
        // 对话分镜：narration 为空，使用空字符串或空对象
        processedNarration = {
          text: '',
          pov: 'third_person',
          estimatedDuration: 0,
        };
      } else if (typeof s.narration === 'string') {
        // 向后兼容：如果是字符串，转换为对象格式
        processedNarration = {
          text: s.narration,
          pov: 'third_person',
          estimatedDuration: estimateDuration(s.narration, 'neutral'),
        };
      } else if (s.narration === null || s.narration === undefined) {
        // 如果未定义，使用默认值
        processedNarration = {
          text: '',
          pov: 'third_person',
          estimatedDuration: 0,
        };
      } else {
        // 为避免 TypeScript 遇到联合类型推断问题，我们将 narration 存储在一个任意类型变量中
        const rawNarration = s.narration as any;
        processedNarration = {
          text: (rawNarration && rawNarration.text != null) ? rawNarration.text : '',
          pov: (rawNarration && rawNarration.pov && (rawNarration.pov === 'first_person' || rawNarration.pov === 'third_person'))
            ? rawNarration.pov
            : 'third_person', // 保证 pov 是正确枚举值
          estimatedDuration: typeof rawNarration.estimatedDuration === 'number' && !isNaN(rawNarration.estimatedDuration)
            ? rawNarration.estimatedDuration
            : estimateDuration(rawNarration.text || '', 'neutral'),
        };
      }

      return {
        id: `scene_${chapterId}_${idx}`,
        order: s.sceneNumber ?? idx,
        globalOrder: chapter.order * 100 + idx,
        narration: processedNarration,

        // v8.0.0: 构建 shots 数组（从 parsed 数据或 visual 字段）
        shots: s.shots && s.shots.length > 0 ? s.shots.map((shot, shotIdx) => {
          const shotMotion = shot.motionType || 'static';
          const shotPrompt = shot.visual?.prompt || '';
          // Bug 2 修复：shot 级别的 videoPrompt 由 prompt + 运镜描述 拼接生成
          const shotVideoPrompt = shotPrompt
            ? `${shotPrompt}, ${motionDescriptions[shotMotion] || 'static shot'}, cinematic quality, smooth motion`
            : '';

          // 自动填充角色参考图
          const referenceImages = (shot.characterNames || [])
            .map(name => {
              const char = project.characterLibrary.find(c => c.name === name);
              const primaryImage = char?.visual?.referenceImages?.find(r => r.isPrimary);
              if (primaryImage) {
                return {
                  id: primaryImage.id,
                  url: primaryImage.url,
                  description: primaryImage.description
                };
              }
              return null;
            })
            .filter(img => img !== null) as any[];

          return {
            shotIndex: shot.shotIndex ?? shotIdx,
            type: shot.type || 'environment',
            characterNames: shot.characterNames,
            environmentName: shot.environmentName,
            characterState: shot.characterState,
            visual: {
              prompt: shotPrompt,
              videoPrompt: shotVideoPrompt,
              motionType: shotMotion,
              referenceImages: referenceImages.length > 0 ? referenceImages : undefined,
            },
            motionType: shotMotion,
            estimatedDuration: shot.estimatedDuration || 2000,
            actualDuration: shot.actualDuration,
            lipSyncText: shot.lipSyncText,
            soundEffect: shot.soundEffect,
            assets: {},
          };
        }) : [
          // 如果没有 shots，创建默认 shot
          {
            shotIndex: 0,
            type: sceneType === 'dialogue' ? 'speaker' : 'environment',
            visual: {
              prompt: sceneVisual?.prompt || '',
              videoPrompt: sceneVisual?.videoPrompt || '',
              motionType: motionType as MotionType,
            },
            motionType: motionType as MotionType,
            estimatedDuration: 2000,
          }
        ],


        // v8.0.0: 对话分镜也需要保留 characters 以支持下游逻辑（如生成语音的角色关联）
        characters: (s.characters || []).map((c) => ({
          name: c.name,
          dialogue: c.dialogue,
        })),
        sceneType: sceneType as SceneType | undefined,
        // 修复：过滤 soundEffects 中的人声和 BGM 描述，只保留纯音效
        // 优化：将逗号分隔的多个音效描述拆分为独立条目
        soundEffects: (s.soundEffects || [])
          .flatMap((sfxStr) => {
            // 按逗号拆分多个音效描述（如 "wind howling, empty hall, ambient wind" → 3 个独立音效）
            const parts = sfxStr.split(',').map(s => s.trim()).filter(s => s.length > 0);
            return parts.map(part => ({ effect: part, description: part }));
          })
          .filter((sfx) => {
            const effectLower = sfx.effect.toLowerCase();

            // 人声关键词（使用词边界匹配，避免误杀）
            const voicePatterns = [
              /\bvoice\b/i, /\bspeaking\b/i, /\bchanting\b/i, /\bsinging\b/i, /\bvocal\b/i,
              /\bvoice rise\b/i, /\bdeep voice\b/i, /\bvoice resonance\b/i,
              /\bsudden voice\b/i, /\bvoice drop\b/i,
            ];
            // BGM 关键词（使用词边界匹配）
            const bgmPatterns = [
              /\bbackground music\b/i, /\bbgm\b/i, /\borchestral\b/i,
              /\bpiano solo\b/i, /\bguitar solo\b/i, /\bdrum solo\b/i,
              /\bmelody\b/i, /\btheme\b/i, /\bscore\b/i,
            ];
            // 允许的纯音效关键词（白名单）
            const sfxPatterns = [
              /\bheartbeat\b/i, /\bbreath\b/i, /\bfootstep\b/i, /\bwind\b/i,
              /\bthunder\b/i, /\blightning\b/i, /\bdoor\b/i, /\bwindow\b/i,
              /\bsword\b/i, /\bmetal\b/i, /\bclash\b/i, /\bclink\b/i,
              /\brustle\b/i, /\bfabric\b/i, /\bwood\b/i, /\bstone\b/i,
              /\becho\b/i, /\bambient\b/i, /\bdron\b/i, /\bhum\b/i,
              /\bboom\b/i, /\bbass\b/i, /\btension\b/i, /\batmosphere\b/i,
              /\bsudden\b/i, /\bsharp\b/i, /\bloud\b/i, /\bsoft\b/i,
              /\bmagic\b/i, /\bpower\b/i, /\bsurge\b/i, /\bcrystal\b/i,
              /\bempty\b/i, /\bhall\b/i, /\bhowling\b/i, /\bgasp\b/i,
              /\bquiet\b/i, /\bstop\b/i, /\bsilence\b/i, /\bair\b/i,
            ];

            const isVoice = voicePatterns.some(pattern => pattern.test(effectLower));
            const isBgm = bgmPatterns.some(pattern => pattern.test(effectLower));
            const isSfx = sfxPatterns.some(pattern => pattern.test(effectLower));

            // 过滤规则：排除人声和 BGM，保留纯音效
            // 如果是白名单音效且不是人声/BGM，则保留
            if (isSfx && !isVoice && !isBgm) return true;
            // 如果不在白名单但也不在人声/BGM 黑名单中，也保留（兼容新音效类型）
            if (!isSfx && !isVoice && !isBgm) return true;
            return false;
          }) as SoundEffect[],
        audio: {
          narrationRange: [0, 1] as [number, number],
          characterPieces: [],
          bufferTime: 0,
        },
        timeline: {
          finalStart: 0,
          finalEnd: 0,
        },
        // v8.1.0 新增：传递场景空间布局信息
        spatialLayout: s.spatialLayout,
        assets: {},
        // Bug 3 修复：优先用环境名称查找库中的 ID；fallback 才用 name（后面的循环会再次尝试覆盖）
        sceneEnvironmentId: s.environment?.name
          ? (existingEnvNames.get(s.environment.name) ?? s.environment.name)
          : undefined,
        // Bug 1 修复：totalDuration 由 shots.actualDuration/estimatedDuration 之和计算
        // 优化：使用 narration.estimatedDuration 作为基准（已经过情绪校准）
        totalDuration: s.shots && s.shots.length > 0
          ? Math.round(s.shots.reduce((sum, shot) => sum + (shot.estimatedDuration || 2000), 0))
          : 2000,
      };
    });

    logToFile(`[parse] Mapped scenes: ${scenes.length}`);
    scenes.forEach((s, idx) => {
      if (s.sceneType === 'dialogue') {
        logToFile(`[parse] Scene ${idx} characters: ${JSON.stringify(s.characters || [])}`);
      }
    });

    const existingNames = new Set(
      project.characterLibrary.map((c) => c.name)
    );

    // Bug 4 修复：从 shots 中也收集角色名，防止 Director 产生 Element Extraction 没抓到的角色
    const charactersFromShots = new Set<string>();
    for (const scene of scenes) {
      if (scene.shots) {
        for (const shot of scene.shots) {
          if (shot.characterNames && Array.isArray(shot.characterNames)) {
            for (const charName of shot.characterNames) {
              if (charName && !existingNames.has(charName)) {
                charactersFromShots.add(charName);
              }
            }
          }
        }
      }
    }

    // 将 parsed.characters 中的角色名也加入待处理集合
    const charactersToProcess = [...parsed.characters];
    for (const shotCharName of charactersFromShots) {
      if (!charactersToProcess.some(c => c.name === shotCharName)) {
        charactersToProcess.push({
          name: shotCharName,
          description: "分镜中提及的角色",
          role: 'minor' as any
        });
      }
    }

    const newCharacterNames = charactersToProcess
      .filter((c) => !existingNames.has(c.name))
      .map((c) => c.name);

    // 将新角色添加到角色库
    for (const char of charactersToProcess) {
      if (!existingNames.has(char.name)) {
        const newChar: CharacterProfile = {
          name: char.name,
          visual: {
            basePrompt: char.basePrompt || char.description,
            traits: char.visualTraits || {
              appearance: char.description,
              ageApparent: '未知',
              distinctiveFeatures: char.traits || [],
              temperament: '未知',
            },
            referenceImages: [],
            outfits: [],
          },
          voice: {
            voiceType: 'zh_male_shaonianzixin_moon_bigtts',
            name: '默认音色',
            speed: 1,
            pitch: 0,
          },
          metadata: {
            firstAppearance: chapter.order,
            appearanceCount: 1,
            type: char.role === 'protagonist' ? 'protagonist' : char.role === 'antagonist' ? 'major' : 'minor',
          },
        };
        project.characterLibrary.push(newChar);
        existingNames.add(char.name);
      }
    }

    // 处理环境库（existingEnvNames 已在上方初始化，此处追加新发现的环境）
    const newEnvironmentNames: string[] = [];

    for (const env of parsed.environments) {
      if (!existingEnvNames.has(env.name)) {
        const newEnv: SceneEnvironment = {
          id: `env_${Date.now()}_${env.name.replace(/\s+/g, '')}`,
          name: env.name,
          description: env.description,
          referenceImageUrl: '',
          createdPrompt: env.description,
          isSystemGenerated: false,
        };
        if (!(project as IProject & { sceneEnvironmentLibrary?: SceneEnvironment[] }).sceneEnvironmentLibrary) {
          (project as IProject & { sceneEnvironmentLibrary?: SceneEnvironment[] }).sceneEnvironmentLibrary = [];
        }
        ((project as IProject & { sceneEnvironmentLibrary?: SceneEnvironment[] }).sceneEnvironmentLibrary).push(newEnv);
        existingEnvNames.set(env.name, newEnv.id);
        newEnvironmentNames.push(env.name);
      }
    }

    for (let i = 0; i < scenes.length; i++) {
      const parsedScene = parsed.scenes[i];
      if (parsedScene.environment?.name) {
        const envId = existingEnvNames.get(parsedScene.environment.name);
        if (envId) {
          scenes[i].sceneEnvironmentId = envId;
        }
      }
    }

    if (parsed.bgmPrompt) {
      chapter.metadata = chapter.metadata || {};
      chapter.metadata.bgmPrompt = parsed.bgmPrompt;
    }

    chapter.scenes = scenes as unknown as typeof chapter.scenes;
    await saveProject(project);

    onProgress?.(`后端业务数据落库完毕，章节 ${chapterId} 解析正式提交流水线！`);

    return {
      success: true,
      data: { scenes, newCharacterNames, newEnvironmentNames },
    };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    console.error(`[parseChapter] Error:`, msg);
    console.error(`[parseChapter] Stack:`, error instanceof Error ? error.stack : 'N/A');
    return { success: false, error: msg };
  }
}
