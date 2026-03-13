/**
 * 场景合并逻辑单元测试
 * 测试同一说话人连续对话场景的合并功能
 */

import { describe, it, expect } from 'vitest';
import type { DirectorScript } from './2-director';

/**
 * 模拟 mergeConsecutiveDialogueScenes 函数（从 orchestrator.ts 复制逻辑）
 */
function mergeConsecutiveDialogueScenes(scenes: DirectorScript['scenes']): DirectorScript['scenes'] {
  if (scenes.length <= 1) return scenes;

  const narratorBlacklist = ['旁白', 'narrator', '叙述者', '解说', '画外音'];
  const isNarratorName = (name: string | null | undefined): boolean =>
    !name || narratorBlacklist.some(n => name.toLowerCase().includes(n));

  const mergeDialogueGroup = (group: DirectorScript['scenes']): DirectorScript['scenes'][0] => {
    if (group.length === 1) return group[0];

    const firstScene = group[0];
    const mergedLine = group.map(s => s.line).filter(Boolean).join(' ');

    let globalShotIndex = 0;
    const mergedShots = group.flatMap((s, idx) =>
      s.shots.map((shot) => {
        const isShot = idx === 0 && globalShotIndex === 0;
        const result = {
          ...shot,
          shotIndex: globalShotIndex++,
          lipSyncText: isShot ? shot.lipSyncText : undefined,
          type: isShot ? shot.type :
                shot.type === 'speaker' ? 'listener' : shot.type,
        };
        return result;
      })
    );

    const totalDuration = mergedShots.reduce((sum, shot) => sum + (shot.estimatedDuration || 2000), 0);

    return {
      ...firstScene,
      line: mergedLine || firstScene.line,
      shots: mergedShots,
      totalDuration,
      splitInfo: firstScene.splitInfo,
    };
  };

  const merged: DirectorScript['scenes'] = [];
  let currentGroup: DirectorScript['scenes'] = [];
  let lastSpeaker: string | null = null;

  for (let i = 0; i < scenes.length; i++) {
    const scene = scenes[i];
    const firstSpeakerShot = scene.shots?.find(s => s.type === 'speaker');
    const currentSpeaker = firstSpeakerShot?.characterNames?.[0] || null;
    const isDialogue = scene.sceneType === 'dialogue' && currentSpeaker && !isNarratorName(currentSpeaker);

    if (isDialogue && lastSpeaker && currentSpeaker === lastSpeaker) {
      currentGroup.push(scene);
    } else {
      if (currentGroup.length > 0) {
        merged.push(mergeDialogueGroup(currentGroup));
      }
      if (isDialogue) {
        currentGroup = [scene];
      } else {
        merged.push(scene);
        currentGroup = [];
      }
    }

    lastSpeaker = isDialogue ? currentSpeaker : null;
  }

  if (currentGroup.length > 0) {
    merged.push(mergeDialogueGroup(currentGroup));
  }

  return merged;
}

/**
 * 辅助函数：创建测试场景
 */
function createScene(params: {
  sceneNumber: number;
  sceneType: string;
  line: string;
  speaker?: string;
  shotCount?: number;
  estimatedDuration?: number;
}): DirectorScript['scenes'][0] {
  const shotCount = params.shotCount || 1;
  const duration = params.estimatedDuration || 2000;

  return {
    sceneNumber: params.sceneNumber,
    sceneType: params.sceneType as any,
    line: params.line,
    spatialLayout: '测试空间布局',
    shots: Array.from({ length: shotCount }, (_, i) => ({
      shotIndex: i,
      type: params.speaker ? 'speaker' : 'environment',
      characterNames: params.speaker ? [params.speaker] : [],
      environmentName: '测试环境',
      visual: {
        shotType: 'medium' as any,
        pov: 'third_person',
        description: '测试画面',
        lighting: '侧光',
      },
      motion: 'static' as any,
      estimatedDuration: duration / shotCount,
      lipSyncText: params.speaker ? params.line : undefined,
    })),
    totalDuration: duration,
  };
}

describe('场景合并逻辑', () => {
  describe('mergeConsecutiveDialogueScenes', () => {
    it('应该合并同一说话人的连续对话场景', () => {
      const scenes: DirectorScript['scenes'] = [
        createScene({ sceneNumber: 1, sceneType: 'dialogue', line: '经脉闭塞。', speaker: '顾德海', shotCount: 1 }),
        createScene({ sceneNumber: 2, sceneType: 'dialogue', line: '万中无一。', speaker: '顾德海', shotCount: 1 }),
      ];

      const result = mergeConsecutiveDialogueScenes(scenes);

      expect(result.length).toBe(1);
      expect(result[0].line).toBe('经脉闭塞。 万中无一。');
      expect(result[0].shots.length).toBe(2);
      expect(result[0].shots[0].shotIndex).toBe(0);
      expect(result[0].shots[1].shotIndex).toBe(1);
    });

    it('不应该合并不同说话人的对话场景', () => {
      const scenes: DirectorScript['scenes'] = [
        createScene({ sceneNumber: 1, sceneType: 'dialogue', line: '你是谁？', speaker: '顾玄', shotCount: 1 }),
        createScene({ sceneNumber: 2, sceneType: 'dialogue', line: '我是顾德海。', speaker: '顾德海', shotCount: 1 }),
        createScene({ sceneNumber: 3, sceneType: 'dialogue', line: '幸会。', speaker: '顾玄', shotCount: 1 }),
      ];

      const result = mergeConsecutiveDialogueScenes(scenes);

      expect(result.length).toBe(3); // 三个场景说话人交替，不合并
    });

    it('不应该合并旁白场景', () => {
      const scenes: DirectorScript['scenes'] = [
        createScene({ sceneNumber: 1, sceneType: 'monologue', line: '顾家验灵殿内，气氛庄严肃穆。', speaker: undefined, shotCount: 1 }),
        createScene({ sceneNumber: 2, sceneType: 'monologue', line: '顾德海手持玉璧，神色威严。', speaker: undefined, shotCount: 1 }),
      ];

      const result = mergeConsecutiveDialogueScenes(scenes);

      expect(result.length).toBe(2); // 旁白场景不合并
    });

    it('应该保留旁白场景和对话场景的混合', () => {
      const scenes: DirectorScript['scenes'] = [
        createScene({ sceneNumber: 1, sceneType: 'monologue', line: '顾家验灵殿内。', speaker: undefined }),
        createScene({ sceneNumber: 2, sceneType: 'dialogue', line: '经脉闭塞。', speaker: '顾德海' }),
        createScene({ sceneNumber: 3, sceneType: 'dialogue', line: '万中无一。', speaker: '顾德海' }),
        createScene({ sceneNumber: 4, sceneType: 'monologue', line: '全场哗然。', speaker: undefined }),
      ];

      const result = mergeConsecutiveDialogueScenes(scenes);

      expect(result.length).toBe(3);
      expect(result[0].sceneType).toBe('monologue');
      expect(result[1].sceneType).toBe('dialogue');
      expect(result[1].line).toBe('经脉闭塞。 万中无一。');
      expect(result[2].sceneType).toBe('monologue');
    });

    it('应该正确处理旁白角色名', () => {
      const scenes: DirectorScript['scenes'] = [
        createScene({ sceneNumber: 1, sceneType: 'dialogue', line: '这是哪里？', speaker: '旁白', shotCount: 1 }),
        createScene({ sceneNumber: 2, sceneType: 'dialogue', line: '经脉闭塞。', speaker: '顾德海', shotCount: 1 }),
        createScene({ sceneNumber: 3, sceneType: 'dialogue', line: '万中无一。', speaker: '顾德海', shotCount: 1 }),
      ];

      const result = mergeConsecutiveDialogueScenes(scenes);

      expect(result.length).toBe(2);
      expect(result[0].line).toBe('这是哪里？');
      expect(result[1].line).toBe('经脉闭塞。 万中无一。');
    });

    it('空场景数组应返回空数组', () => {
      const result = mergeConsecutiveDialogueScenes([]);
      expect(result).toEqual([]);
    });

    it('单个场景应原样返回', () => {
      const scenes: DirectorScript['scenes'] = [
        createScene({ sceneNumber: 1, sceneType: 'dialogue', line: '只有一句台词。', speaker: '顾德海' }),
      ];

      const result = mergeConsecutiveDialogueScenes(scenes);

      expect(result.length).toBe(1);
      expect(result[0].line).toBe('只有一句台词。');
    });

    it('应该正确合并多个连续对话组', () => {
      const scenes: DirectorScript['scenes'] = [
        // 第一组：顾德海连续 2 句
        createScene({ sceneNumber: 1, sceneType: 'dialogue', line: '第一句。', speaker: '顾德海' }),
        createScene({ sceneNumber: 2, sceneType: 'dialogue', line: '第二句。', speaker: '顾德海' }),
        // 间隔：顾玄 1 句
        createScene({ sceneNumber: 3, sceneType: 'dialogue', line: '中间句。', speaker: '顾玄' }),
        // 第二组：顾德海连续 2 句
        createScene({ sceneNumber: 4, sceneType: 'dialogue', line: '第三句。', speaker: '顾德海' }),
        createScene({ sceneNumber: 5, sceneType: 'dialogue', line: '第四句。', speaker: '顾德海' }),
      ];

      const result = mergeConsecutiveDialogueScenes(scenes);

      expect(result.length).toBe(3);
      expect(result[0].line).toBe('第一句。 第二句。');
      expect(result[1].line).toBe('中间句。');
      expect(result[2].line).toBe('第三句。 第四句。');
    });

    it('合并后的 shotIndex 应该是连续的全局索引', () => {
      const scenes: DirectorScript['scenes'] = [
        createScene({ sceneNumber: 1, sceneType: 'dialogue', line: '第一句。', speaker: '顾德海', shotCount: 2 }),
        createScene({ sceneNumber: 2, sceneType: 'dialogue', line: '第二句。', speaker: '顾德海', shotCount: 2 }),
      ];

      const result = mergeConsecutiveDialogueScenes(scenes);

      expect(result[0].shots.length).toBe(4);
      expect(result[0].shots.map(s => s.shotIndex)).toEqual([0, 1, 2, 3]);
    });

    it('合并后只有第一个 shot 保留 lipSyncText', () => {
      const scenes: DirectorScript['scenes'] = [
        createScene({ sceneNumber: 1, sceneType: 'dialogue', line: '第一句。', speaker: '顾德海', shotCount: 1 }),
        createScene({ sceneNumber: 2, sceneType: 'dialogue', line: '第二句。', speaker: '顾德海', shotCount: 1 }),
      ];

      const result = mergeConsecutiveDialogueScenes(scenes);

      expect(result[0].shots.length).toBe(2);
      expect(result[0].shots[0].lipSyncText).toBe('第一句。');
      expect(result[0].shots[1].lipSyncText).toBeUndefined();
    });

    it('合并后第一个 shot 保留 speaker 类型，后续 speaker 转为 listener', () => {
      const scenes: DirectorScript['scenes'] = [
        createScene({ sceneNumber: 1, sceneType: 'dialogue', line: '第一句。', speaker: '顾德海', shotCount: 1 }),
        createScene({ sceneNumber: 2, sceneType: 'dialogue', line: '第二句。', speaker: '顾德海', shotCount: 1 }),
      ];

      const result = mergeConsecutiveDialogueScenes(scenes);

      expect(result[0].shots.length).toBe(2);
      expect(result[0].shots[0].type).toBe('speaker');
      expect(result[0].shots[1].type).toBe('listener');
    });
  });
});
