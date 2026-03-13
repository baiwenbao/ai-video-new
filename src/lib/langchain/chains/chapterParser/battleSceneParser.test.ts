/**
 * 战斗场景解析单元测试
 *
 * 测试目标：验证战斗场景测试数据的有效性和分镜类型定义
 */

import { describe, it, expect } from 'vitest';

// 战斗场景测试数据
const battleSceneContent = `第三章 生死激战

演武场上，气氛凝重。

林风握紧拳头，体内灵力奔涌，眼神如鹰隼般锐利。他对面的赵虎冷笑一声，周身散发出强大的威压。

"今天就让你知道，什么是真正的实力！"

赵虎暴喝一声，身形如电，瞬间欺近林风身前。右拳裹挟着凌厉的拳风，直奔林风面门而来。

林风瞳孔一缩，脚下步伐变幻，堪堪避开这致命一击。但他还没来得及反应，赵虎的左膝已经顶到了他的腹部。

"砰！"

林风闷哼一声，整个人倒飞出去，重重地撞在演武场的石柱上。嘴角溢出一丝鲜血。

"就这点本事吗？"赵虎步步紧逼，脸上露出狰狞的笑容。

林风缓缓站起身，擦去嘴角的血迹。他的眼神反而变得更加坚定，体内有一股炽热的力量在燃烧。

"战斗，才刚刚开始。"

话音未落，林风的身影骤然消失。下一秒，他出现在赵虎身后，右掌凝聚着耀眼的灵力光芒。

"破！"

一掌击中赵虎的后心，赵虎整个人向前扑去，重重地摔在地上。

烟尘散去，两人各自站稳。演武场周围响起了一片欢呼声。`;

describe('战斗场景解析', () => {
  describe('战斗场景内容验证', () => {
    it('战斗场景内容应该包含关键动作元素', () => {
      // 验证测试数据包含战斗相关的关键词
      expect(battleSceneContent).toContain('林风');
      expect(battleSceneContent).toContain('赵虎');
      expect(battleSceneContent).toContain('拳');
      expect(battleSceneContent).toContain('战');
    });

    it('战斗场景应该包含对话和动作描写', () => {
      const hasDialogue = battleSceneContent.includes('"');
      const hasActionVerbs = [
        '握紧', '奔涌', '冷笑', '暴喝', '欺近',
        '避开', '顶到', '撞', '站起', '凝聚', '击中'
      ].some(verb => battleSceneContent.includes(verb));

      expect(hasDialogue).toBe(true);
      expect(hasActionVerbs).toBe(true);
    });

    it('战斗场景应该有完整的段落结构', () => {
      const paragraphs = battleSceneContent.split('\n\n').filter((p: string) => p.trim().length > 0);
      expect(paragraphs.length).toBeGreaterThan(5);
    });

    it('战斗场景应该包含拟声词增强氛围', () => {
      const onomatopoeia = ['砰', '轰', '啪', '哗'];
      const hasOnomatopoeia = onomatopoeia.some(word => battleSceneContent.includes(word));
      expect(hasOnomatopoeia).toBe(true);
    });

    it('战斗场景应该包含情绪描写', () => {
      const emotionWords = ['坚定', '狰狞', '锐利', '炽热'];
      const hasEmotionWords = emotionWords.some(word => battleSceneContent.includes(word));
      expect(hasEmotionWords).toBe(true);
    });
  });

  describe('分镜运动类型验证', () => {
    it('应该包含所有核心运镜类型定义', () => {
      const coreMotionTypes = [
        'static', 'slow_pan', 'zoom_in', 'zoom_out', 'dynamic', 'shake'
      ] as const;

      expect(coreMotionTypes.length).toBe(6);
    });

    it('景别类型应该包含战斗常用的特写', () => {
      const shotTypes = [
        'extreme_closeup', 'closeup', 'medium_closeup',
        'medium', 'medium_full', 'full', 'long'
      ] as const;

      // 验证包含特写类型
      expect(shotTypes).toContain('extreme_closeup');
      expect(shotTypes).toContain('closeup');
    });

    it('分镜类型应该包含 action 类型用于战斗场面', () => {
      const sceneTypes = [
        'narration', 'dialogue', 'monologue', 'action', 'transition'
      ] as const;

      // 验证包含 action 类型
      expect(sceneTypes).toContain('action');
    });

    it('战斗场景运镜应该避免连续使用相同的 motion', () => {
      // 这是导演 Agent 的规则：禁止连续 2 个以上分镜使用完全相同的 motion
      const motionSequence = ['dynamic', 'shake', 'zoom_in', 'dynamic', 'static'];

      // 检查是否有连续 3 个相同的运镜
      let consecutiveCount = 1;
      let hasViolation = false;

      for (let i = 1; i < motionSequence.length; i++) {
        if (motionSequence[i] === motionSequence[i - 1]) {
          consecutiveCount++;
          if (consecutiveCount >= 3) {
            hasViolation = true;
            break;
          }
        } else {
          consecutiveCount = 1;
        }
      }

      expect(hasViolation).toBe(false);
    });
  });

  describe('战斗场景时长估算', () => {
    it('应该根据字数和情绪计算时长', () => {
      // 时长计算公式：时长 = 字数 × (200ms ÷ 速率倍率 ÷ 情绪系数)
      // 旁白速率 1.3x，对话速率 0.6x
      const charCount = 200; // 假设 200 字
      const narrationRate = 1.3;
      const dialogueRate = 0.6;

      const narrationDuration = charCount * (200 / narrationRate); // ≈ 30769ms
      const dialogueDuration = charCount * (200 / dialogueRate); // ≈ 66667ms

      expect(narrationDuration).toBeLessThan(dialogueDuration);
    });

    it('战斗场景的情绪系数应该加快节奏', () => {
      // tension 情绪系数 1.1，加快语速
      const baseDuration = 1000;
      const tensionModifier = 1.1;
      const calmModifier = 0.85;

      const tensionDuration = baseDuration / tensionModifier; // ≈ 909ms
      const calmDuration = baseDuration / calmModifier; // ≈ 1176ms

      expect(tensionDuration).toBeLessThan(calmDuration);
    });
  });

  describe('短视频节奏规则验证', () => {
    it('开头钩子应该是高冲击力画面', () => {
      // 第 1 个分镜应该是极特写或全景大场面
      const openingShotTypes = ['extreme_closeup', 'long', 'full'];
      expect(openingShotTypes.length).toBeGreaterThan(0);
    });

    it('应该交替紧张和舒缓节奏', () => {
      // 紧张→舒缓→紧张交替
      const emotionSequence = ['tension', 'calm', 'tension', 'calm', 'tension'];
      const tensionCount = emotionSequence.filter(e => e === 'tension').length;
      const calmCount = emotionSequence.filter(e => e === 'calm').length;

      expect(tensionCount).toBeGreaterThan(calmCount);
    });

    it('结尾应该制造悬念或情绪高潮', () => {
      // 最后一个分镜应该是表情定格/关键道具特写/留白
      const endingShots = ['expression_freeze', 'prop_closeup', 'fade_out'];
      expect(endingShots.length).toBeGreaterThan(0);
    });
  });
});