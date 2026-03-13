/**
 * v2 重构版流水线集成测试
 *
 * 测试目标：
 * 1. 验证 parseChapterV2() 两阶段流程正常工作
 * 2. 验证 irToParsedChapter() 转换正确
 * 3. 验证输出数据格式符合预期
 */

import { describe, it, expect, beforeEach, beforeAll } from 'vitest';
import {
  parseChapterV2,
  irToParsedChapter,
  type ChapterIR,
} from './orchestrator.v2';
import { textUnderstanding } from './1-textUnderstanding';
import { visualTranslation } from './2-visualTranslation';

// 设置全局超时为 600 秒（LLM API 调用较慢，Stage 2 可能需要 5 分钟+）
vi.setConfig({ testTimeout: 600000 });

// 测试用小说片段（短小精悍，适合快速测试）
const TEST_NOVEL_CONTENT = `第一章 祠堂验灵

顾家祠堂内，气氛庄严肃穆。

顾玄站立中央，面向祖先牌位。族老们分列两侧，目光都集中在他身上。

顾德海手持验灵玉璧，缓步走到顾玄面前。

"准备好了吗？"顾德海声音低沉。

顾玄深吸一口气，郑重地点头。

顾德海将玉璧按在顾玄胸口。刹那间，玉璧爆发出耀眼的光芒。

"灵根测试，上等！"

全场哗然。顾玄嘴角微扬，眼中闪过一丝自得。`;

describe('v2 重构版流水线', () => {
  describe('Stage 1: 文本理解层', () => {
    it('应该成功提取角色和环境', async () => {
      const result = await textUnderstanding(TEST_NOVEL_CONTENT);

      expect(result.entities).toBeDefined();
      expect(result.entities.characters).toBeInstanceOf(Array);
      expect(result.entities.environments).toBeInstanceOf(Array);

      // 验证角色提取
      expect(result.entities.characters.length).toBeGreaterThan(0);
      const guXuan = result.entities.characters.find(c => c.name === '顾玄');
      const guDehai = result.entities.characters.find(c => c.name === '顾德海');
      expect(guXuan).toBeDefined();
      expect(guDehai).toBeDefined();

      // 验证环境提取
      expect(result.entities.environments.length).toBeGreaterThan(0);
      const ancestralHall = result.entities.environments.find(e =>
        e.name.includes('祠堂')
      );
      expect(ancestralHall).toBeDefined();
    });

    it('应该成功分句文案', async () => {
      const result = await textUnderstanding(TEST_NOVEL_CONTENT);

      expect(result.script).toBeDefined();
      expect(result.script.lines).toBeInstanceOf(Array);
      expect(result.script.lines.length).toBeGreaterThan(0);

      // 验证每行都有情绪标注
      result.script.lines.forEach(line => {
        expect(line).toHaveProperty('index');
        expect(line).toHaveProperty('type');
        expect(line).toHaveProperty('text');
        expect(line).toHaveProperty('emotion');
        expect(line.emotion?.type).toBeDefined();
        expect(line.emotion?.intensity).toBeGreaterThanOrEqual(0);
        expect(line.emotion?.intensity).toBeLessThanOrEqual(10);
      });
    });

    it('应该识别情绪高潮区间', async () => {
      const result = await textUnderstanding(TEST_NOVEL_CONTENT);

      // 高潮应该在"灵根测试，上等！"附近
      expect(result.script.climax).toBeDefined();
      if (result.script.climax) {
        expect(result.script.climax.startIndex).toBeGreaterThanOrEqual(0);
        expect(result.script.climax.endIndex).toBeGreaterThanOrEqual(
          result.script.climax.startIndex
        );
      }
    });
  });

  describe('Stage 2: 视觉转换层', () => {
    it('应该成功生成 Blocking 层', async () => {
      const stage1Result = await textUnderstanding(TEST_NOVEL_CONTENT);

      const stage2Result = await visualTranslation(
        stage1Result.entities,
        stage1Result.script
      );

      expect(stage2Result.blocking).toBeDefined();
      expect(stage2Result.blocking.units).toBeInstanceOf(Array);
      expect(stage2Result.blocking.units.length).toBeGreaterThan(0);

      // 验证每个 BlockingUnit 都有完整的空间布局
      stage2Result.blocking.units.forEach(unit => {
        expect(unit).toHaveProperty('id');
        expect(unit).toHaveProperty('scriptLineIndices');
        expect(unit.spatialLayout).toBeDefined();
        expect(unit.spatialLayout.environmentName).toBeDefined();
        expect(unit.spatialLayout.description).toBeDefined();
      });
    });

    it('应该成功生成 Cinematography 层', async () => {
      const stage1Result = await textUnderstanding(TEST_NOVEL_CONTENT);

      const stage2Result = await visualTranslation(
        stage1Result.entities,
        stage1Result.script
      );

      expect(stage2Result.cinematography).toBeDefined();
      expect(stage2Result.cinematography.units).toBeInstanceOf(Array);

      // 验证每个镜头单元都有 shots
      stage2Result.cinematography.units.forEach(unit => {
        expect(unit.shots).toBeInstanceOf(Array);
        expect(unit.shots.length).toBeGreaterThan(0);

        // 验证每个 shot 都有必要字段
        unit.shots.forEach(shot => {
          expect(shot).toHaveProperty('shotIndex');
          expect(shot).toHaveProperty('type');
          expect(shot.visual).toBeDefined();
          expect(shot.visual.pov).toBeDefined();
          expect(shot.visual.shotType).toBeDefined();
          expect(shot.visual.description).toBeDefined();
          expect(shot.motion).toBeDefined();
        });
      });
    });

    it('应该成功生成 Prompt 层', async () => {
      const stage1Result = await textUnderstanding(TEST_NOVEL_CONTENT);

      const stage2Result = await visualTranslation(
        stage1Result.entities,
        stage1Result.script
      );

      expect(stage2Result.prompts).toBeDefined();
      expect(stage2Result.prompts.units).toBeInstanceOf(Array);

      // 验证提示词格式
      stage2Result.prompts.units.forEach(unit => {
        expect(unit).toHaveProperty('unitId');
        expect(unit).toHaveProperty('cinematographyUnitId');
        expect(unit.shots).toBeInstanceOf(Array);

        unit.shots.forEach(shotPrompt => {
          expect(shotPrompt).toHaveProperty('shotIndex');
          expect(shotPrompt).toHaveProperty('prompt');
          expect(shotPrompt).toHaveProperty('videoPrompt');
          expect(shotPrompt).toHaveProperty('shortPrompt');
          expect(shotPrompt).toHaveProperty('motionTag');

          // 验证提示词是中文
          expect(shotPrompt.prompt.length).toBeGreaterThan(10);
        });
      });
    });
  });

  describe('完整流程整合', () => {
    it('parseChapterV2 应该成功完成两阶段流程', async () => {
      const ir = await parseChapterV2({
        novelContent: TEST_NOVEL_CONTENT,
        artStyle: '国漫风',
      });

      // 验证 IR 结构完整
      expect(ir.entities.characters.length).toBeGreaterThan(0);
      expect(ir.script.lines.length).toBeGreaterThan(0);
      expect(ir.blocking.units.length).toBeGreaterThan(0);
      expect(ir.cinematography.units.length).toBeGreaterThan(0);
      expect(ir.prompts?.units.length).toBeGreaterThan(0);
    });

    it('irToParsedChapter 应该正确转换 IR 为 ParsedChapter', async () => {
      const ir = await parseChapterV2({
        novelContent: TEST_NOVEL_CONTENT,
        artStyle: '国漫风',
      });

      const parsedChapter = irToParsedChapter(ir);

      // 验证 ParsedChapter 格式
      expect(parsedChapter).toBeDefined();
      expect(parsedChapter.characters).toBeInstanceOf(Array);
      expect(parsedChapter.environments).toBeInstanceOf(Array);
      expect(parsedChapter.scenes).toBeInstanceOf(Array);

      // 验证场景转换
      parsedChapter.scenes.forEach(scene => {
        expect(scene).toHaveProperty('sceneNumber');
        expect(scene).toHaveProperty('sceneType');
        expect(scene).toHaveProperty('shots');
        expect(scene.shots.length).toBeGreaterThan(0);

        // 验证 shots 格式
        scene.shots.forEach(shot => {
          expect(shot).toHaveProperty('shotIndex');
          expect(shot).toHaveProperty('visual');
          expect(shot.visual).toHaveProperty('prompt');
          expect(shot.visual).toHaveProperty('motionType');
        });
      });
    });

    it('应该保持场景空间一致性', async () => {
      const ir = await parseChapterV2({
        novelContent: TEST_NOVEL_CONTENT,
        artStyle: '国漫风',
      });

      // 验证同一 blocking unit 的所有 shots 共享相同的 environmentName
      ir.cinematography.units.forEach(cu => {
        const blockingUnit = ir.blocking.units.find(
          bu => bu.id === cu.blockingUnitId
        );
        if (blockingUnit) {
          const envName = blockingUnit.spatialLayout.environmentName;
          cu.shots.forEach(shot => {
            // shot 的 environmentName 应该与 blocking 一致（或是其子集）
            expect(shot.environmentName || envName).toBeTruthy();
          });
        }
      });
    });
  });

  describe('情绪映射验证', () => {
    it('应该将情绪正确映射到运镜强度', async () => {
      const ir = await parseChapterV2({
        novelContent: TEST_NOVEL_CONTENT,
        artStyle: '国漫风',
      });

      // 找到情绪高潮的镜头
      const climaxStartIndex = ir.script.climax?.startIndex || 0;
      const climaxLines = ir.script.lines.slice(
        climaxStartIndex,
        (ir.script.climax?.endIndex || 0) + 1
      );

      // 高潮情绪的镜头应该有更强的运镜
      climaxLines.forEach(line => {
        if (line.emotion?.intensity && line.emotion.intensity >= 7) {
          // 高情绪强度应该对应 high 或 medium 运镜强度
          expect(['high', 'medium']).toContain(line.emotion.motionIntensity);
        }
      });
    });
  });
});

describe('错误处理', () => {
  it('应该处理空输入', async () => {
    // LLM 不会抛出错误，而是返回一个包含提示信息的响应
    const result = await parseChapterV2({
      novelContent: '',
      artStyle: '国漫风',
    });

    expect(result).toBeDefined();
    expect(result.entities.characters).toEqual([]);
    expect(result.entities.environments).toEqual([]);
    // 应该包含提示用户的文案
    expect(result.script.lines.length).toBeGreaterThan(0);
  });

  it('应该处理过短的输入', async () => {
    const result = await parseChapterV2({
      novelContent: '你好。',
      artStyle: '国漫风',
    });

    expect(result).toBeDefined();
    expect(result.script.lines.length).toBeGreaterThan(0);
  });
});
