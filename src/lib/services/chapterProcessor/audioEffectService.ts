import { getProjectAndChapter, saveProject } from './utils';
import type { StepResult } from './types';

/**
 * 这是一个占位的音频效果生成服务（SFX 和 BGM）。
 * 实际项目中可以接入 ElevenLabs API 生成 SFX，或者 Suno/Udio API 生成背景音乐。
 */

// 模拟音效生成 (SFX)
async function generateSfxApiCall(prompt: string): Promise<{ success: boolean; url?: string; durationMs?: number }> {
    console.log(`[SFX Mock API] Generating Sound Effect for prompt: "${prompt}"`);
    // 模拟 API 调用延迟
    await new Promise(resolve => setTimeout(resolve, 500));

    // 在真实场景中，这里调用实际 API，下载生成的音频，返回OSS路径
    // 例如：
    // const res = await elevenLabsSfxClient.generate({ text: prompt });
    // const url = await uploadToStorage(res.audioBuffer);
    // return { success: true, url, durationMs: ... };

    // 这里作为占位，假装成功，但因为没有真实音效资源，我们不返回实际的 path，
    // 这样混音阶段就不会真正使用真实的音效（或者你可以返回一段本地预设的空白音频）。
    return { success: true, durationMs: 2000 };
}

// 模拟背景音乐生成 (BGM)
async function generateBgmApiCall(prompt: string): Promise<{ success: boolean; url?: string; durationMs?: number }> {
    console.log(`[BGM Mock API] Generating Background Music for prompt: "${prompt}"`);
    await new Promise(resolve => setTimeout(resolve, 1000));

    // 目前返回模拟成功
    return { success: true };
}

export async function generateAudioEffects(
    projectId: string,
    chapterId: string
): Promise<StepResult<{ processedSfx: number; bgmGenerated: boolean }>> {
    try {
        const result = await getProjectAndChapter(projectId, chapterId);
        if (!result) {
            return { success: false, error: 'Project or chapter not found' };
        }
        const { project, chapter } = result;

        console.log(`[generateAudioEffects] Started processing SFX and BGM for chapter ${chapterId}...`);

        let processedSfx = 0;

        // 1. 生成每个镜头的音效 (SFX)
        for (const scene of chapter.scenes) {
            if (scene.shots && scene.shots.length > 0) {
                for (const shot of scene.shots) {
                    if (shot.soundEffect && !shot.soundEffectAudioPath) {
                        const apiResult = await generateSfxApiCall(shot.soundEffect);
                        if (apiResult.success && apiResult.url) {
                            shot.soundEffectAudioPath = apiResult.url;
                            shot.soundEffectDuration = apiResult.durationMs || 2000;
                            processedSfx++;
                        }
                    }
                }
            }
        }

        // 2. 生成全章节背景音乐 (BGM)
        let bgmGenerated = false;
        const bgmPrompt = chapter.metadata?.bgmPrompt;

        if (bgmPrompt && !chapter.audio?.backgroundMusicPath) {
            const bgmResult = await generateBgmApiCall(bgmPrompt);
            if (bgmResult.success && bgmResult.url) {
                chapter.audio = chapter.audio || {};
                chapter.audio.backgroundMusicPath = bgmResult.url;
                bgmGenerated = true;
            }
        }

        console.log(`[generateAudioEffects] Success: processed ${processedSfx} SFX, BGM generated = ${bgmGenerated}`);

        await saveProject(project);

        return {
            success: true,
            data: { processedSfx, bgmGenerated }
        };
    } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        console.error('[generateAudioEffects] Error:', msg);
        return { success: false, error: msg };
    }
}
