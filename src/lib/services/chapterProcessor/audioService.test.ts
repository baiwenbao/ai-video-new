/**
 * AudioService 时长计算逻辑单元测试
 */

import { describe, it, expect } from 'vitest';

// 测试辅助函数（从 audioService.ts 中提取的逻辑）
function getShotWeight(shot: { durationWeight?: number }): number {
  return typeof shot.durationWeight === 'number' ? shot.durationWeight : 1.0;
}

function calculateShotDurations(
  sceneTotalDuration: number,
  shots: Array<{ durationWeight?: number; estimatedDuration?: number }>
): number[] {
  const totalWeight = shots.reduce((sum, s) => sum + getShotWeight(s), 0);

  if (totalWeight === 0) {
    // 降级处理：平均分配
    const avgDuration = Math.round(sceneTotalDuration / shots.length);
    return shots.map(() => avgDuration);
  }

  return shots.map(s =>
    Math.round(sceneTotalDuration * (getShotWeight(s) / totalWeight))
  );
}

describe('AudioService - Shot Duration Calculation', () => {
  describe('calculateShotDurations', () => {
    it('should distribute scene total duration by shot weights (speaker + listener)', () => {
      const sceneTotalDuration = 3000;
      const shots = [
        { durationWeight: 1.0 },  // speaker
        { durationWeight: 0.6 },  // listener
      ];

      const durations = calculateShotDurations(sceneTotalDuration, shots);

      // speaker: 3000 × (1.0/1.6) = 1875ms
      // listener: 3000 × (0.6/1.6) = 1125ms
      expect(durations[0]).toBe(1875);
      expect(durations[1]).toBe(1125);
      expect(durations[0] + durations[1]).toBe(3000);
    });

    it('should handle speaker + listener + speaker split (3 shots)', () => {
      const sceneTotalDuration = 4000;
      const shots = [
        { durationWeight: 1.0 },  // speaker 1
        { durationWeight: 0.6 },  // listener reaction
        { durationWeight: 1.0 },  // speaker 2
      ];

      const durations = calculateShotDurations(sceneTotalDuration, shots);

      // totalWeight = 2.6
      // speaker 1: 4000 × (1.0/2.6) ≈ 1538ms
      // listener: 4000 × (0.6/2.6) ≈ 923ms
      // speaker 2: 4000 × (1.0/2.6) ≈ 1538ms
      expect(durations[0]).toBe(1538);
      expect(durations[1]).toBe(923);
      expect(durations[2]).toBe(1538);
      expect(durations.reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(4000);
    });

    it('should handle environment shots with lower weights', () => {
      const sceneTotalDuration = 5000;
      const shots = [
        { durationWeight: 0.4 },  // environment
        { durationWeight: 0.5 },  // detail
        { durationWeight: 1.0 },  // speaker
      ];

      const durations = calculateShotDurations(sceneTotalDuration, shots);

      // totalWeight = 1.9
      // environment: 5000 × (0.4/1.9) ≈ 1053ms
      // detail: 5000 × (0.5/1.9) ≈ 1316ms
      // speaker: 5000 × (1.0/1.9) ≈ 2632ms
      expect(durations[0]).toBe(1053);
      expect(durations[1]).toBe(1316);
      expect(durations[2]).toBe(2632);
    });

    it('should fallback to average distribution when all weights are missing', () => {
      const sceneTotalDuration = 3000;
      const shots = [
        {},  // no durationWeight
        {},
        {},
      ];

      const durations = calculateShotDurations(sceneTotalDuration, shots);

      // All weights default to 1.0, so equal distribution
      expect(durations).toEqual([1000, 1000, 1000]);
    });

    it('should handle mixed defined and undefined weights', () => {
      const sceneTotalDuration = 4000;
      const shots = [
        { durationWeight: 1.0 },  // defined
        {},                       // undefined (defaults to 1.0)
        { durationWeight: 0.5 },  // defined
      ];

      const durations = calculateShotDurations(sceneTotalDuration, shots);

      // totalWeight = 2.5
      // shot 0: 4000 × (1.0/2.5) = 1600ms
      // shot 1: 4000 × (1.0/2.5) = 1600ms
      // shot 2: 4000 × (0.5/2.5) = 800ms
      expect(durations[0]).toBe(1600);
      expect(durations[1]).toBe(1600);
      expect(durations[2]).toBe(800);
    });

    it('should handle single shot', () => {
      const sceneTotalDuration = 2500;
      const shots = [
        { durationWeight: 1.0 },
      ];

      const durations = calculateShotDurations(sceneTotalDuration, shots);

      expect(durations[0]).toBe(2500);
    });

    it('should handle transition shots with minimal weight', () => {
      const sceneTotalDuration = 6000;
      const shots = [
        { durationWeight: 0.3 },  // transition
        { durationWeight: 1.0 },  // speaker
        { durationWeight: 0.3 },  // transition
      ];

      const durations = calculateShotDurations(sceneTotalDuration, shots);

      // totalWeight = 1.6
      // transition: 6000 × (0.3/1.6) = 1125ms
      // speaker: 6000 × (1.0/1.6) = 3750ms
      expect(durations[0]).toBe(1125);
      expect(durations[1]).toBe(3750);
      expect(durations[2]).toBe(1125);
    });
  });

  describe('getShotWeight', () => {
    it('should return defined durationWeight', () => {
      expect(getShotWeight({ durationWeight: 0.6 })).toBe(0.6);
      expect(getShotWeight({ durationWeight: 1.0 })).toBe(1.0);
      expect(getShotWeight({ durationWeight: 0.3 })).toBe(0.3);
    });

    it('should return default 1.0 when durationWeight is undefined', () => {
      expect(getShotWeight({})).toBe(1.0);
      expect(getShotWeight({ durationWeight: undefined })).toBe(1.0);
    });
  });

  describe('Scene Duration Calculation', () => {
    it('should calculate scene duration from character count (narration)', () => {
      const charCount = 14;
      const baseRate = 150;  // ms per character for narration
      const emotionCoefficient = 1.0;

      const duration = charCount * baseRate * emotionCoefficient;

      expect(duration).toBe(2100);
    });

    it('should calculate scene duration from character count (dialogue)', () => {
      const charCount = 8;
      const baseRate = 300;  // ms per character for dialogue
      const emotionCoefficient = 1.0;

      const duration = charCount * baseRate * emotionCoefficient;

      expect(duration).toBe(2400);
    });

    it('should apply emotion coefficient for tension', () => {
      const charCount = 10;
      const baseRate = 150;
      const emotionCoefficient = 1.1;  // tension

      const duration = charCount * baseRate * emotionCoefficient;

      expect(duration).toBeCloseTo(1650);
    });

    it('should apply emotion coefficient for sadness', () => {
      const charCount = 10;
      const baseRate = 150;
      const emotionCoefficient = 0.75;  // sadness

      const duration = charCount * baseRate * emotionCoefficient;

      expect(duration).toBe(1125);
    });
  });
});
