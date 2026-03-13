/**
 * 爆款指标追踪与分析
 *
 * 基于抖音/快手/B 站数据，追踪和分析动态漫的爆款指标
 */

/**
 * 爆款指标数据
 */
export interface ViralMetrics {
  // 基础数据
  videoId: string;
  platform: string;
  publishDate: string;

  // 完播率
  completionRate: {
    first3Seconds: number;  // 前 3 秒完播率（决定算法推荐）
    first10Seconds: number; // 前 10 秒完播率
    first30Seconds: number; // 前 30 秒完播率
    overall: number;        // 整体完播率
  };

  // 互动率
  engagement: {
    likeRate: number;    // 点赞率 = 点赞数 / 播放数
    shareRate: number;   // 分享率 = 分享数 / 播放数
    commentRate: number; // 评论率 = 评论数 / 播放数
    followRate: number;  // 关注率 = 新增关注 / 播放数
  };

  // 传播指标
  viral: {
    playCount: number;    // 播放量
    shareCount: number;   // 分享数
    saveCount: number;    // 收藏数
    duetCount: number;    // 合拍数（抖音）
    remixCount: number;   // 二创数
  };

  // 流量来源
  trafficSource: {
    recommendation: number;  // 推荐页占比
    search: number;          // 搜索占比
    profile: number;         // 主页占比
    share: number;           // 分享进入占比
  };

  // 观众画像
  audienceProfile: {
    ageGroups: Record<string, number>;  // 年龄段分布
    genders: Record<string, number>;     // 性别分布
    regions: Record<string, number>;     // 地域分布
  };
}

/**
 * 爆款潜力评估结果
 */
export interface ViralPotentialResult {
  /** 是否具备爆款潜力 */
  isViralPotential: boolean;

  /** 爆款指数（0-100） */
  viralScore: number;

  /** 评级 */
  rating: 'S' | 'A' | 'B' | 'C' | 'D';

  /** 优势分析 */
  strengths: string[];

  /** 待改进点 */
  weaknesses: string[];

  /** 优化建议 */
  suggestions: string[];
}

/**
 * 爆款指标阈值（基于行业数据）
 */
export const VIRAL_THRESHOLDS = {
  // S 级爆款（播放量 1000 万+）
  S: {
    first3SecondsCompletion: 0.75,  // 前 3 秒完播率 > 75%
    overallCompletion: 0.60,        // 整体完播率 > 60%
    likeRate: 0.08,                 // 点赞率 > 8%
    shareRate: 0.03,                // 分享率 > 3%
  },

  // A 级爆款（播放量 500 万 -1000 万）
  A: {
    first3SecondsCompletion: 0.70,
    overallCompletion: 0.50,
    likeRate: 0.06,
    shareRate: 0.02,
  },

  // B 级小爆（播放量 100 万 -500 万）
  B: {
    first3SecondsCompletion: 0.65,
    overallCompletion: 0.45,
    likeRate: 0.05,
    shareRate: 0.015,
  },

  // C 级达标（播放量 50 万 -100 万）
  C: {
    first3SecondsCompletion: 0.55,
    overallCompletion: 0.35,
    likeRate: 0.03,
    shareRate: 0.01,
  },

  // D 级待优化（播放量 < 50 万）
  D: {
    first3SecondsCompletion: 0,
    overallCompletion: 0,
    likeRate: 0,
    shareRate: 0,
  },
};

/**
 * 判断是否具备爆款潜力
 *
 * @param metrics 指标数据
 * @returns 爆款潜力评估结果
 */
export function evaluateViralPotential(metrics: ViralMetrics): ViralPotentialResult {
  const strengths: string[] = [];
  const weaknesses: string[] = [];
  const suggestions: string[] = [];

  // 计算爆款指数（0-100）
  let viralScore = 0;

  // 1. 前 3 秒完播率（权重 30%）
  const first3Score = Math.min(100, (metrics.completionRate.first3Seconds / 0.75) * 100);
  viralScore += first3Score * 0.3;

  if (metrics.completionRate.first3Seconds >= VIRAL_THRESHOLDS.S.first3SecondsCompletion) {
    strengths.push(`前 3 秒完播率优秀 (${(metrics.completionRate.first3Seconds * 100).toFixed(1)}%)`);
  } else if (metrics.completionRate.first3Seconds < VIRAL_THRESHOLDS.B.first3SecondsCompletion) {
    weaknesses.push(`前 3 秒完播率偏低 (${(metrics.completionRate.first3Seconds * 100).toFixed(1)}%)`);
    suggestions.push('优化开场钩子，增强前 3 秒视觉冲击力');
  }

  // 2. 整体完播率（权重 25%）
  const overallScore = Math.min(100, (metrics.completionRate.overall / 0.60) * 100);
  viralScore += overallScore * 0.25;

  if (metrics.completionRate.overall >= VIRAL_THRESHOLDS.S.overallCompletion) {
    strengths.push(`整体完播率优秀 (${(metrics.completionRate.overall * 100).toFixed(1)}%)`);
  } else if (metrics.completionRate.overall < VIRAL_THRESHOLDS.B.overallCompletion) {
    weaknesses.push(`整体完播率偏低 (${(metrics.completionRate.overall * 100).toFixed(1)}%)`);
    suggestions.push('优化内容节奏，增加情绪起伏');
  }

  // 3. 点赞率（权重 20%）
  const likeScore = Math.min(100, (metrics.engagement.likeRate / 0.08) * 100);
  viralScore += likeScore * 0.2;

  if (metrics.engagement.likeRate >= VIRAL_THRESHOLDS.S.likeRate) {
    strengths.push(`点赞率高 (${(metrics.engagement.likeRate * 100).toFixed(1)}%)`);
  } else if (metrics.engagement.likeRate < VIRAL_THRESHOLDS.B.likeRate) {
    weaknesses.push(`点赞率偏低 (${(metrics.engagement.likeRate * 100).toFixed(1)}%)`);
    suggestions.push('增加名场面设计，提升情绪价值');
  }

  // 4. 分享率（权重 15%）
  const shareScore = Math.min(100, (metrics.engagement.shareRate / 0.03) * 100);
  viralScore += shareScore * 0.15;

  if (metrics.engagement.shareRate >= VIRAL_THRESHOLDS.S.shareRate) {
    strengths.push(`分享率高 (${(metrics.engagement.shareRate * 100).toFixed(1)}%)`);
  } else if (metrics.engagement.shareRate < VIRAL_THRESHOLDS.B.shareRate) {
    weaknesses.push(`分享率偏低 (${(metrics.engagement.shareRate * 100).toFixed(1)}%)`);
    suggestions.push('增加可传播的名场面和台词金句');
  }

  // 5. 流量来源分析（权重 10%）
  const trafficScore = metrics.trafficSource.recommendation >= 0.7 ? 100 : metrics.trafficSource.recommendation * 100;
  viralScore += trafficScore * 0.1;

  if (metrics.trafficSource.recommendation >= 0.7) {
    strengths.push('推荐流量占比高，算法友好');
  } else if (metrics.trafficSource.recommendation < 0.5) {
    weaknesses.push('推荐流量占比偏低');
    suggestions.push('优化前 3 秒完播率，提升算法推荐权重');
  }

  // 确定评级
  let rating: 'S' | 'A' | 'B' | 'C' | 'D' = 'D';
  if (viralScore >= 85) rating = 'S';
  else if (viralScore >= 70) rating = 'A';
  else if (viralScore >= 55) rating = 'B';
  else if (viralScore >= 40) rating = 'C';

  return {
    isViralPotential: viralScore >= 55,
    viralScore: Math.round(viralScore),
    rating,
    strengths,
    weaknesses,
    suggestions,
  };
}

/**
 * 判断是否达到爆款标准
 *
 * @param metrics 指标数据
 * @param targetLevel 目标等级
 * @returns 是否达到
 */
export function isViralPotential(
  metrics: ViralMetrics,
  targetLevel: 'S' | 'A' | 'B' | 'C' = 'B'
): boolean {
  const thresholds = VIRAL_THRESHOLDS[targetLevel];

  return (
    metrics.completionRate.first3Seconds >= thresholds.first3SecondsCompletion &&
    metrics.completionRate.overall >= thresholds.overallCompletion &&
    metrics.engagement.likeRate >= thresholds.likeRate &&
    metrics.engagement.shareRate >= thresholds.shareRate
  );
}

/**
 * 计算预期播放量
 *
 * @param metrics 指标数据
 * @param initialTraffic 初始流量池
 * @returns 预期播放量
 */
export function predictPlayCount(
  metrics: ViralMetrics,
  initialTraffic: number = 500
): number {
  // 简化版播放量预测模型
  // 实际应使用机器学习模型

  const viralScore = evaluateViralPotential(metrics).viralScore;

  // 流量池倍率
  const multiplierMap: Record<string, number> = {
    'S': 20000,  // S 级：2000 万 +
    'A': 10000,  // A 级：500 万 -1000 万
    'B': 2000,   // B 级：100 万 -500 万
    'C': 200,    // C 级：10 万 -50 万
    'D': 20,     // D 级：< 10 万
  };

  const rating = evaluateViralPotential(metrics).rating;
  const baseMultiplier = multiplierMap[rating];

  return Math.round(initialTraffic * baseMultiplier * (viralScore / 50));
}

/**
 * 分析观众画像
 *
 * @param metrics 指标数据
 * @returns 观众画像分析
 */
export function analyzeAudienceProfile(metrics: ViralMetrics): {
  primaryAgeGroup: string;
  primaryGender: string;
  primaryRegion: string;
  insights: string[];
} {
  // 找出主要年龄段
  const ageGroups = metrics.audienceProfile.ageGroups;
  const primaryAgeGroup = Object.entries(ageGroups)
    .sort(([, a], [, b]) => b - a)[0]?.[0] || '未知';

  // 找出主要性别
  const genders = metrics.audienceProfile.genders;
  const primaryGender = Object.entries(genders)
    .sort(([, a], [, b]) => b - a)[0]?.[0] || '未知';

  // 找出主要地域
  const regions = metrics.audienceProfile.regions;
  const primaryRegion = Object.entries(regions)
    .sort(([, a], [, b]) => b - a)[0]?.[0] || '未知';

  const insights: string[] = [];

  // 年龄段洞察
  if (ageGroups['16-24'] > 0.4) {
    insights.push('Z 世代是主要受众，偏好快节奏、强冲击内容');
  }
  if (ageGroups['25-34'] > 0.4) {
    insights.push('年轻白领是主要受众，偏好都市、职场题材');
  }

  // 性别洞察
  if (genders['male'] > 0.6) {
    insights.push('男性用户为主，玄幻、修仙题材更受欢迎');
  }
  if (genders['female'] > 0.6) {
    insights.push('女性用户为主，恋爱、甜宠题材更受欢迎');
  }

  return {
    primaryAgeGroup,
    primaryGender,
    primaryRegion,
    insights,
  };
}

/**
 * 生成优化报告
 *
 * @param metrics 指标数据
 * @returns 优化报告
 */
export function generateOptimizationReport(metrics: ViralMetrics): string {
  const evaluation = evaluateViralPotential(metrics);
  const audienceAnalysis = analyzeAudienceProfile(metrics);

  const report = `
# 爆款动态漫优化报告

## 综合评分
- **爆款指数**: ${evaluation.viralScore}/100
- **评级**: ${evaluation.rating}
- **爆款潜力**: ${evaluation.isViralPotential ? '✅ 是' : '❌ 否'}

## 核心指标
| 指标 | 当前值 | 目标值 (B 级) | 状态 |
|------|--------|--------------|------|
| 前 3 秒完播率 | ${(metrics.completionRate.first3Seconds * 100).toFixed(1)}% | 65% | ${metrics.completionRate.first3Seconds >= 0.65 ? '✅' : '❌'} |
| 整体完播率 | ${(metrics.completionRate.overall * 100).toFixed(1)}% | 45% | ${metrics.completionRate.overall >= 0.45 ? '✅' : '❌'} |
| 点赞率 | ${(metrics.engagement.likeRate * 100).toFixed(1)}% | 5% | ${metrics.engagement.likeRate >= 0.05 ? '✅' : '❌'} |
| 分享率 | ${(metrics.engagement.shareRate * 100).toFixed(1)}% | 1.5% | ${metrics.engagement.shareRate >= 0.015 ? '✅' : '❌'} |

## 观众画像
- **主要年龄段**: ${audienceAnalysis.primaryAgeGroup}
- **主要性别**: ${audienceAnalysis.primaryGender}
- **主要地域**: ${audienceAnalysis.primaryRegion}

## 优势
${evaluation.strengths.map(s => `- ${s}`).join('\n')}

## 待改进
${evaluation.weaknesses.map(w => `- ${w}`).join('\n')}

## 优化建议
${evaluation.suggestions.map(s => `- ${s}`).join('\n')}

## 预期播放量
${predictPlayCount(metrics).toLocaleString()} 次
`.trim();

  return report;
}

/**
 * 追踪指标变化趋势
 */
export interface MetricTrend {
  date: string;
  metrics: ViralMetrics;
}

/**
 * 分析指标趋势
 *
 * @param trends 指标趋势数据
 * @returns 趋势分析
 */
export function analyzeTrend(trends: MetricTrend[]): {
  direction: 'up' | 'down' | 'stable';
  changeRate: number;
  insights: string[];
} {
  if (trends.length < 2) {
    return {
      direction: 'stable',
      changeRate: 0,
      insights: ['数据不足，无法分析趋势'],
    };
  }

  const first = trends[0].metrics;
  const last = trends[trends.length - 1].metrics;

  // 计算综合得分变化
  const firstScore = evaluateViralPotential(first).viralScore;
  const lastScore = evaluateViralPotential(last).viralScore;

  const changeRate = ((lastScore - firstScore) / firstScore) * 100;

  let direction: 'up' | 'down' | 'stable' = 'stable';
  if (changeRate > 10) direction = 'up';
  else if (changeRate < -10) direction = 'down';

  const insights: string[] = [];

  if (direction === 'up') {
    insights.push(`数据呈上升趋势，爆款指数提升 ${changeRate.toFixed(1)}%`);
    insights.push('继续当前优化策略');
  } else if (direction === 'down') {
    insights.push(`数据呈下降趋势，爆款指数下降 ${Math.abs(changeRate).toFixed(1)}%`);
    insights.push('建议重新审视内容和选题');
  } else {
    insights.push('数据相对稳定，可尝试新的优化方向');
  }

  return {
    direction,
    changeRate,
    insights,
  };
}
