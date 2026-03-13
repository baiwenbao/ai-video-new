/**
 * 环境匹配配置
 *
 * 用于从文案中识别环境场景的别称和关键词映射
 */

/**
 * 常见场所后缀及其别称映射
 */
export const SUFFIX_ALIASES: Record<string, string[]> = {
  '大殿': ['大殿', '主殿', '正殿', '殿内'],
  '祠堂': ['祠堂', '宗庙', '祖祠', '祭坛'],
  '山峰': ['山峰', '山顶', '山巅', '山腰', '山下'],
  '密室': ['密室', '石室', '暗室', '密道'],
  '广场': ['广场', '演武场', '场地', '校场'],
  '房间': ['房间', '屋内', '室内', '房里', '屋内'],
  '院子': ['院子', '庭院', '院落', '天井'],
  '洞府': ['洞府', '洞穴', '山洞', '石窟'],
  '阁楼': ['阁楼', '塔楼', '楼阁', '亭台'],
  '宫殿': ['宫殿', '皇宫', '宫殿内'],
  '街道': ['街道', '街上', '路面', '巷子'],
  '森林': ['森林', '树林', '林间', '林中'],
  '河流': ['河流', '河边', '湖畔', '岸边'],
};

/**
 * 环境变化动词库
 * 用于检测场景转换的关键时刻
 */
export const ENV_CHANGE_VERBS = [
  // 位移动词
  '来到', '进入', '回到', '返回', '出现在', '走到', '推开',
  '踏入', '跨入', '迈入', '走进', '跑到', '飞到', '瞬移到', '传送至',
  '抵达', '到达', '回至', '重回', '重返', '置身', '身处', '已至',
  // 时间转换词
  '转眼', '片刻后', '此时', '忽然', '猛地', '顿时', '下一秒',
  '不久后', '随即', '接着', '然后', '与此同时',
];

/**
 * 从环境全称生成别称列表
 *
 * @param envName 环境全称（如"青云宗大殿"）
 * @returns 别称列表（如 ["大殿", "青云宗", "青云"]）
 */
export function generateEnvAliases(envName: string): string[] {
  const aliases: string[] = [];

  // 提取 2-4 字核心词（后缀和前缀）
  for (let len = 2; len <= Math.min(4, envName.length); len++) {
    aliases.push(envName.slice(-len)); // 后缀："大殿"
    aliases.push(envName.slice(0, len)); // 前缀："青云"
  }

  // 根据后缀添加常见别称
  for (const [suffix, aliasList] of Object.entries(SUFFIX_ALIASES)) {
    if (envName.includes(suffix)) {
      aliases.push(...aliasList);
    }
  }

  // 去重并过滤掉原名
  return [...new Set(aliases.filter(a => a !== envName))];
}

/**
 * 环境匹配结果
 */
export interface EnvMatchResult {
  envName: string;
  score: number;
  matchedAlias?: string;
  matchType: 'exact' | 'alias' | 'keyword';
}

/**
 * 为单个环境句子计算匹配评分
 *
 * @param line 文案句子
 * @param environments 环境列表
 * @param envAliasesMap 别称映射表
 * @returns 匹配结果列表
 */
export function matchEnvInLine(
  line: string,
  environments: { name: string; description?: string }[],
  envAliasesMap: Record<string, string[]>
): EnvMatchResult[] {
  const results: EnvMatchResult[] = [];

  for (const env of environments) {
    let score = 0;
    let matchedAlias: string | undefined;
    let matchType: 'exact' | 'alias' | 'keyword' = 'keyword';

    // 完整匹配（最高权重）
    if (line.includes(env.name)) {
      score = 100;
      matchedAlias = env.name;
      matchType = 'exact';
    } else {
      // 别名匹配（中等权重）
      const aliases = envAliasesMap[env.name] || [];
      for (const alias of aliases) {
        if (line.includes(alias)) {
          score = 80;
          matchedAlias = alias;
          matchType = 'alias';
          break;
        }
      }
    }

    // 环境描述关键词匹配（低权重）
    if (score === 0 && env.description) {
      const envKeywords = env.description.split(/[，,。.\s]/).filter(w => w.length >= 2);
      const matchCount = envKeywords.filter(k => line.includes(k)).length;
      if (matchCount > 0) {
        score = 30 * matchCount;
        matchType = 'keyword';
      }
    }

    if (score > 0) {
      results.push({
        envName: env.name,
        score,
        matchedAlias,
        matchType,
      });
    }
  }

  return results;
}
