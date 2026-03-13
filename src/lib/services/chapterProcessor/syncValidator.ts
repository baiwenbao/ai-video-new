/**
 * 音画同步校验器
 *
 * 在视频生成前检查音画时长差异，确保音画同步精度
 *
 * 校验规则：
 * 1. 音频时长 vs 视频时长差异不超过 10%
 * 2. 对话场景：lipSyncText 必须与音频匹配
 * 3. 多镜头场景：各镜头时长之和 = 场景音频时长
 */

import type { Scene } from '@/types';

export interface SyncIssue {
  type: 'duration_mismatch' | 'lipSync_missing' | 'shot_duration_error';
  sceneIndex: number;
  shotIndex?: number;
  expected: number;
  actual: number;
  diff: number;
  tolerance: number;
  message: string;
}

export interface SyncValidationResult {
  valid: boolean;
  issues: SyncIssue[];
  summary: {
    totalScenes: number;
    checkedScenes: number;
    passedScenes: number;
    failedScenes: number;
    avgDurationDiff: number; // 平均时长差异百分比
  };
}

/**
 * 在视频生成前校验音画同步
 *
 * @param scenes - 场景数组
 * @param tolerancePercent - 容差百分比（默认 10%）
 * @returns 校验结果
 */
export function validateAudioVideoSync(
  scenes: Scene[],
  tolerancePercent: number = 10
): SyncValidationResult {
  const issues: SyncIssue[] = [];
  let checkedCount = 0;
  let passedCount = 0;
  let failedCount = 0;
  let totalDiffPercent = 0;

  for (const scene of scenes) {
    const sceneIndex = scene.order ?? 0;

    // 计算音频时长
    const audioDuration = scene.timeline?.finalEnd - (scene.timeline?.finalStart || 0) ||
                          scene.totalDuration ||
                          (scene.audio?.narrationRange
                            ? scene.audio.narrationRange[1] - (scene.audio.narrationRange[0] ?? 0)
                            : 0);

    // 计算视频时长（shots 时长之和）
    const videoDuration = scene.shots?.reduce(
      (sum, shot) => sum + (shot.actualDuration || shot.estimatedDuration || 0),
      0
    ) || 0;

    // 跳过没有音频的场景（纯过渡场景）
    if (audioDuration <= 0) {
      continue;
    }

    checkedCount++;

    // 计算时长差异百分比
    const diff = Math.abs(audioDuration - videoDuration);
    const tolerance = audioDuration * (tolerancePercent / 100);
    const diffPercent = (diff / audioDuration) * 100;

    if (diff > tolerance) {
      // 时长差异超过容差
      issues.push({
        type: 'duration_mismatch',
        sceneIndex,
        expected: audioDuration,
        actual: videoDuration,
        diff,
        tolerance,
        message: `场景 ${sceneIndex + 1}: 音画时长差异 ${diff}ms (${diffPercent.toFixed(1)}%)，超过容差 ${tolerancePercent}%`,
      });
      failedCount++;
    } else {
      passedCount++;
      totalDiffPercent += diffPercent;
    }

    // 检查 lipSync 文本（对话场景）
    if (scene.sceneType === 'dialogue') {
      for (const [shotIndex, shot] of (scene.shots || []).entries()) {
        if (shot.type === 'speaker' && !shot.lipSyncText) {
          issues.push({
            type: 'lipSync_missing',
            sceneIndex,
            shotIndex,
            expected: 1,
            actual: 0,
            diff: 1,
            tolerance: 0,
            message: `场景 ${sceneIndex + 1} 镜头${shotIndex}: 对话场景缺少 lipSyncText`,
          });
        }
      }
    }

    // 检查多镜头场景的时长分配
    if ((scene.shots?.length || 0) > 1) {
      const shotDurations = scene.shots?.map(s => s.actualDuration || s.estimatedDuration || 0) || [];
      const sumFromShots = shotDurations.reduce((a, b) => a + b, 0);

      // 检查各镜头时长之和是否等于场景总时长
      const sceneTotalDuration = scene.totalDuration || audioDuration;
      const shotSumDiff = Math.abs(sumFromShots - sceneTotalDuration);
      const shotSumTolerance = sceneTotalDuration * 0.15; // 15% 容差（多镜头场景放宽）

      if (shotSumDiff > shotSumTolerance) {
        issues.push({
          type: 'shot_duration_error',
          sceneIndex,
          expected: sceneTotalDuration,
          actual: sumFromShots,
          diff: shotSumDiff,
          tolerance: shotSumTolerance,
          message: `场景 ${sceneIndex + 1}: ${scene.shots?.length}个镜头时长之和 (${sumFromShots}ms) 与场景总时长 (${sceneTotalDuration}ms) 不匹配`,
        });
      }
    }
  }

  return {
    valid: issues.length === 0,
    issues,
    summary: {
      totalScenes: scenes.length,
      checkedScenes: checkedCount,
      passedScenes: passedCount,
      failedScenes: failedCount,
      avgDurationDiff: checkedCount > 0 ? totalDiffPercent / passedCount : 0,
    },
  };
}

/**
 * 生成校验报告（用于日志或 API 响应）
 */
export function generateSyncReport(result: SyncValidationResult): string {
  const lines: string[] = [];

  lines.push('='.repeat(60));
  lines.push('音画同步校验报告');
  lines.push('='.repeat(60));
  lines.push(`总场景数：${result.summary.totalScenes}`);
  lines.push(`已校验：${result.summary.checkedScenes}`);
  lines.push(`通过：${result.summary.passedScenes}`);
  lines.push(`失败：${result.summary.failedScenes}`);
  lines.push(`平均时长差异：${result.summary.avgDurationDiff.toFixed(2)}%`);
  lines.push('');

  if (result.issues.length > 0) {
    lines.push('问题列表：');
    lines.push('-'.repeat(40));
    for (const issue of result.issues) {
      lines.push(`[${issue.type}] ${issue.message}`);
      if (issue.shotIndex !== undefined) {
        lines.push(`  └─ 镜头 ${issue.shotIndex + 1}`);
      }
      lines.push(`  └─ 期望：${issue.expected}ms, 实际：${issue.actual}ms, 差异：${issue.diff}ms`);
    }
  } else {
    lines.push('✅ 所有校验通过！');
  }

  lines.push('='.repeat(60));

  return lines.join('\n');
}
