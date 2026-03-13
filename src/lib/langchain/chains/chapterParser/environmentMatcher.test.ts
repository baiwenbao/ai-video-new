/**
 * 环境匹配器测试
 */

import { describe, it, expect } from 'vitest';
import { generateEnvAliases, matchEnvInLine, ENV_CHANGE_VERBS } from './environmentMatcher';

describe('environmentMatcher', () => {
  describe('generateEnvAliases', () => {
    it('应该从全称生成后缀和前缀别名', () => {
      const aliases = generateEnvAliases('青云宗大殿');
      expect(aliases).toContain('大殿');
      expect(aliases).toContain('青云');
      expect(aliases).toContain('青云宗');
    });

    it('应该添加常见场所别称', () => {
      const aliases = generateEnvAliases('青云宗大殿');
      expect(aliases).toContain('主殿');
      expect(aliases).toContain('正殿');
    });

    it('应该去重并过滤原名', () => {
      const aliases = generateEnvAliases('大殿');
      expect(aliases).not.toContain('大殿'); // 原名被过滤
      expect(new Set(aliases).size).toBe(aliases.length); // 无重复
    });

    it('应该处理短名称', () => {
      const aliases = generateEnvAliases('密室');
      expect(aliases.length).toBeGreaterThan(0);
    });
  });

  describe('ENV_CHANGE_VERBS', () => {
    it('应该包含常见位移动词', () => {
      expect(ENV_CHANGE_VERBS).toContain('来到');
      expect(ENV_CHANGE_VERBS).toContain('进入');
      expect(ENV_CHANGE_VERBS).toContain('回到');
    });

    it('应该包含时间转换词', () => {
      expect(ENV_CHANGE_VERBS).toContain('转眼');
      expect(ENV_CHANGE_VERBS).toContain('片刻后');
    });
  });

  describe('matchEnvInLine', () => {
    const mockEnvironments = [
      { name: '青云宗大殿', description: '宏伟的宫殿，金碧辉煌' },
      { name: '后山密室', description: '昏暗的石室，气氛阴森' },
      { name: '宗门广场', description: '宽阔的演武场，四周环绕建筑' },
    ];

    const envAliasesMap = {
      '青云宗大殿': generateEnvAliases('青云宗大殿'),
      '后山密室': generateEnvAliases('后山密室'),
      '宗门广场': generateEnvAliases('宗门广场'),
    };

    it('应该匹配完整环境名', () => {
      const results = matchEnvInLine('他走进青云宗大殿', mockEnvironments, envAliasesMap);
      expect(results.length).toBe(1);
      expect(results[0].envName).toBe('青云宗大殿');
      expect(results[0].matchType).toBe('exact');
      expect(results[0].score).toBe(100);
    });

    it('应该匹配别名', () => {
      const results = matchEnvInLine('大殿内气氛凝重', mockEnvironments, envAliasesMap);
      expect(results.length).toBeGreaterThan(0);
      expect(results[0].envName).toBe('青云宗大殿');
      expect(results[0].matchType).toBe('alias');
    });

    it('应该匹配描述关键词', () => {
      const results = matchEnvInLine('金碧辉煌的大厅', mockEnvironments, envAliasesMap);
      const match = results.find(r => r.envName === '青云宗大殿');
      expect(match).toBeDefined();
      expect(match?.matchType).toBe('keyword');
    });

    it('无匹配时返回空数组', () => {
      const results = matchEnvInLine('今天天气真好', mockEnvironments, envAliasesMap);
      expect(results.length).toBe(0);
    });

    it('应该优先返回高分匹配', () => {
      const results = matchEnvInLine('青云宗大殿金碧辉煌', mockEnvironments, envAliasesMap);
      expect(results.length).toBeGreaterThan(0);
      // 完整匹配应该分数最高
      const sorted = [...results].sort((a, b) => b.score - a.score);
      expect(sorted[0].envName).toBe('青云宗大殿');
    });
  });
});
