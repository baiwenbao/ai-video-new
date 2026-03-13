import { Scene } from '@/types/scene';


export interface SceneWithTimeline extends Scene {
  timeline: {
    finalStart: number;
    finalEnd: number;
  };
  duration: number;
}

/**
 * 将 Mongoose Document 转换为普通对象
 * 解决展开运算符无法正确展开嵌套子文档的问题
 */
function toPlainObject(obj: any): any {
  if (obj && typeof obj.toObject === 'function' && typeof obj.toJSON === 'function') {
    // Mongoose Document，使用 toJSON 获取完整数据
    return obj.toJSON({ virtuals: false, transform: false });
  }
  return obj;
}

export function calculateTimeline(scenes: Scene[]): SceneWithTimeline[] {
  let globalPointer = 0;
  let prevNarrationEnd = 0;  // 上一个场景的旁白结束时间

  return scenes.map((scene, index) => {
    // 转换为普通对象，解决 Mongoose Document 嵌套字段访问问题
    const sceneObj = toPlainObject(scene);

    // v8.0.0 优先逻辑：如果 audioService 已经计算并填充了 timeline.duration，直接使用
    // 这样可以确保对话分镜、多模式分镜的时长精准一致
    if (sceneObj.timeline?.duration && sceneObj.timeline.duration > 0) {
      const duration = sceneObj.timeline.duration;
      const start = globalPointer;
      const end = start + duration;
      globalPointer = end;

      // 同时更新旁白指针，保持旁白轴连续性
      if (sceneObj.audio?.narrationRange?.[1]) {
        prevNarrationEnd = sceneObj.audio.narrationRange[1];
      }

      return {
        ...sceneObj,
        timeline: {
          ...sceneObj.timeline,
          finalStart: start,
          finalEnd: end,
        },
        duration,
      };
    }

    // --- 回退逻辑（旧模式） ---
    // 1. 角色对话时长（角色音结束时间）
    let charMaxEnd = 0;
    if (sceneObj.audio?.characterPieces && sceneObj.audio.characterPieces.length > 0) {
      for (const piece of sceneObj.audio.characterPieces) {
        const pieceEnd = (piece.startTime ?? 0) + (piece.duration ?? 0);
        charMaxEnd = Math.max(charMaxEnd, pieceEnd);
      }
    }

    // 2. 场景时长计算
    const currentNarrationEnd = sceneObj.audio?.narrationRange?.[1] ?? 0;
    const currentAudioEnd = Math.max(currentNarrationEnd, charMaxEnd);

    // 第一个场景从 0 开始，后续场景从上一场景的音频结束时间开始
    const sceneStart = index === 0 ? 0 : prevNarrationEnd;
    const sceneDur = Math.max(0, currentAudioEnd - sceneStart);

    const start = globalPointer;
    const end = start + sceneDur;
    globalPointer = end;

    // 只有当有真实旁白时才更新 prevNarrationEnd
    if (currentNarrationEnd > 0) {
      prevNarrationEnd = currentNarrationEnd;
    }

    return {
      ...sceneObj,
      timeline: {
        ...sceneObj.timeline,
        finalStart: start,
        finalEnd: end,
      },
      duration: sceneDur,
    };
  });
}

export function formatDuration(ms: number): string {
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
}
