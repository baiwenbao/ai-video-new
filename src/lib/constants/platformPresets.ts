/**
 * 平台适配预设
 *
 * 为不同短视频平台（抖音/快手/B 站/YouTube）提供最优化的输出配置
 */

export type PlatformType = 'douyin' | 'kuaishou' | 'bilibili' | 'youtube' | 'xiaohongshu';

export interface PlatformPreset {
  /** 平台名称 */
  name: string;

  /** 画面比例 */
  aspectRatio: string;

  /** 推荐分辨率 */
  resolution: string;

  /** 推荐时长范围（秒） */
  duration: {
    min: number;
    max: number;
    optimal: number;  // 最佳时长
  };

  /** 帧率 */
  fps: number;

  /** 视频编码 */
  videoCodec: string;

  /** 音频编码 */
  audioCodec: string;

  /** 比特率配置 */
  bitrate: {
    video: string;  // 视频比特率
    audio: string;  // 音频比特率
  };

  /** 字幕样式 */
  subtitleStyle: SubtitleStyle;

  /** 水印位置 */
  watermarkPosition: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' | 'none';

  /** 封面图配置 */
  coverImage: CoverImageConfig;

  /** 标签/话题建议 */
  tags: string[];

  /** 发布时段建议 */
  optimalPostTime: string[];

  /** 平台特色功能 */
  features: PlatformFeature[];
}

export interface SubtitleStyle {
  /** 字体大小 */
  fontSize: 'small' | 'medium' | 'large' | 'extra-large';

  /** 字体样式 */
  fontStyle: 'normal' | 'bold' | 'anime-style';

  /** 字体颜色 */
  fontColor: string;

  /** 描边颜色 */
  strokeColor: string;

  /** 背景色 */
  backgroundColor: string;

  /** 位置 */
  position: 'bottom' | 'center' | 'top';

  /** 动画效果 */
  animation: 'none' | 'fade' | 'slide' | 'typewriter';
}

export interface CoverImageConfig {
  /** 是否生成封面 */
  enabled: boolean;

  /** 封面比例 */
  aspectRatio: string;

  /** 封面文字 */
  textOverlay: boolean;

  /** 关键帧位置 */
  keyFramePosition: 'start' | 'middle' | 'end' | 'custom';
}

export interface PlatformFeature {
  /** 功能名称 */
  name: string;

  /** 功能描述 */
  description: string;

  /** 是否启用 */
  enabled: boolean;
}

/**
 * 平台预设配置库
 */
export const PLATFORM_PRESETS: Record<PlatformType, PlatformPreset> = {
  // ==================== 抖音 ====================
  'douyin': {
    name: '抖音',
    aspectRatio: '9:16',  // 竖屏
    resolution: '1080x1920',
    duration: {
      min: 30,
      max: 60,
      optimal: 45,  // 抖音爆款视频平均时长
    },
    fps: 30,
    videoCodec: 'libx264',
    audioCodec: 'aac',
    bitrate: {
      video: '8000k',
      audio: '128k',
    },
    subtitleStyle: {
      fontSize: 'large',
      fontStyle: 'bold',
      fontColor: '#FFFFFF',
      strokeColor: '#000000',
      backgroundColor: 'rgba(0,0,0,0.3)',
      position: 'bottom',
      animation: 'fade',
    },
    watermarkPosition: 'bottom-right',
    coverImage: {
      enabled: true,
      aspectRatio: '9:16',
      textOverlay: true,
      keyFramePosition: 'custom',  // 选择最吸引人的帧
    },
    tags: [
      '#动态漫',
      '#AI 动画',
      '#小说改编',
      '#二次元',
      '#爆款推荐',
    ],
    optimalPostTime: [
      '12:00-13:00',  // 午休时间
      '18:00-19:00',  // 下班时间
      '21:00-23:00',  // 睡前时间
    ],
    features: [
      {
        name: '合拍',
        description: '允许用户与视频合拍',
        enabled: true,
      },
      {
        name: '杜埃特效',
        description: '抖音特色滤镜和特效',
        enabled: false,
      },
      {
        name: '热门音乐',
        description: '使用抖音热门 BGM',
        enabled: true,
      },
    ],
  },

  // ==================== 快手 ====================
  'kuaishou': {
    name: '快手',
    aspectRatio: '9:16',
    resolution: '1080x1920',
    duration: {
      min: 30,
      max: 60,
      optimal: 40,
    },
    fps: 30,
    videoCodec: 'libx264',
    audioCodec: 'aac',
    bitrate: {
      video: '8000k',
      audio: '128k',
    },
    subtitleStyle: {
      fontSize: 'large',
      fontStyle: 'bold',
      fontColor: '#FFFFFF',
      strokeColor: '#000000',
      backgroundColor: 'rgba(0,0,0,0.3)',
      position: 'bottom',
      animation: 'slide',
    },
    watermarkPosition: 'bottom-right',
    coverImage: {
      enabled: true,
      aspectRatio: '9:16',
      textOverlay: true,
      keyFramePosition: 'custom',
    },
    tags: [
      '#动态漫',
      '#AI 动画',
      '#快手二次元',
      '#小说推荐',
    ],
    optimalPostTime: [
      '11:00-13:00',
      '17:00-19:00',
      '20:00-22:00',
    ],
    features: [
      {
        name: '魔法表情',
        description: '快手特色表情特效',
        enabled: false,
      },
      {
        name: '同城推送',
        description: '优先推送给同城用户',
        enabled: true,
      },
    ],
  },

  // ==================== B 站 ====================
  'bilibili': {
    name: '哔哩哔哩',
    aspectRatio: '16:9',  // 横屏
    resolution: '1920x1080',
    duration: {
      min: 60,
      max: 300,
      optimal: 120,  // B 站用户偏好中长视频
    },
    fps: 60,  // B 站用户偏好高帧率
    videoCodec: 'libx264',
    audioCodec: 'aac',
    bitrate: {
      video: '10000k',
      audio: '192k',
    },
    subtitleStyle: {
      fontSize: 'medium',
      fontStyle: 'anime-style',
      fontColor: '#FFFFFF',
      strokeColor: '#000000',
      backgroundColor: 'rgba(0,0,0,0.5)',
      position: 'bottom',
      animation: 'fade',
    },
    watermarkPosition: 'top-right',
    coverImage: {
      enabled: true,
      aspectRatio: '16:9',
      textOverlay: true,
      keyFramePosition: 'custom',
    },
    tags: [
      '#动态漫',
      '#AI 动画',
      '#小说改编',
      '#国漫',
      '#二次元',
      '#原创动画',
    ],
    optimalPostTime: [
      '12:00-14:00',
      '18:00-20:00',
      '21:00-23:00',
    ],
    features: [
      {
        name: '弹幕优化',
        description: '为弹幕互动优化画面布局',
        enabled: true,
      },
      {
        name: '分区投稿',
        description: '投稿至动画区',
        enabled: true,
      },
      {
        name: '互动视频',
        description: '支持分支剧情选择',
        enabled: false,
      },
    ],
  },

  // ==================== YouTube ====================
  'youtube': {
    name: 'YouTube',
    aspectRatio: '16:9',
    resolution: '3840x2160',  // 4K
    duration: {
      min: 60,
      max: 600,
      optimal: 180,
    },
    fps: 60,
    videoCodec: 'libx264',
    audioCodec: 'aac',
    bitrate: {
      video: '20000k',  // 4K 需要更高比特率
      audio: '256k',
    },
    subtitleStyle: {
      fontSize: 'medium',
      fontStyle: 'bold',
      fontColor: '#FFFFFF',
      strokeColor: '#000000',
      backgroundColor: 'rgba(0,0,0,0.5)',
      position: 'bottom',
      animation: 'fade',
    },
    watermarkPosition: 'top-right',
    coverImage: {
      enabled: true,
      aspectRatio: '16:9',
      textOverlay: true,
      keyFramePosition: 'custom',
    },
    tags: [
      '#Anime',
      '#AIAnimation',
      '#ChineseAnimation',
      '#WebNovel',
      '#MotionComic',
    ],
    optimalPostTime: [
      '14:00-16:00',  // 美国东部时间早上
      '20:00-22:00',  // 美国东部时间晚上
    ],
    features: [
      {
        name: '多语言字幕',
        description: '支持多语言字幕轨道',
        enabled: true,
      },
      {
        name: '会员专享',
        description: '设置会员专享内容',
        enabled: false,
      },
      {
        name: 'Shorts 适配',
        description: '同时生成竖屏 Shorts 版本',
        enabled: true,
      },
    ],
  },

  // ==================== 小红书 ====================
  'xiaohongshu': {
    name: '小红书',
    aspectRatio: '3:4',  // 小红书特色比例
    resolution: '1080x1440',
    duration: {
      min: 30,
      max: 60,
      optimal: 45,
    },
    fps: 30,
    videoCodec: 'libx264',
    audioCodec: 'aac',
    bitrate: {
      video: '8000k',
      audio: '128k',
    },
    subtitleStyle: {
      fontSize: 'medium',
      fontStyle: 'bold',
      fontColor: '#FFFFFF',
      strokeColor: '#000000',
      backgroundColor: 'rgba(0,0,0,0.3)',
      position: 'bottom',
      animation: 'fade',
    },
    watermarkPosition: 'bottom-right',
    coverImage: {
      enabled: true,
      aspectRatio: '3:4',
      textOverlay: true,
      keyFramePosition: 'custom',
    },
    tags: [
      '#动态漫',
      '#AI 动画',
      '#小说推荐',
      '#二次元',
      '#小红书创作',
    ],
    optimalPostTime: [
      '08:00-09:00',  // 早高峰
      '12:00-13:00',
      '19:00-21:00',
    ],
    features: [
      {
        name: '笔记关联',
        description: '关联图文笔记',
        enabled: true,
      },
      {
        name: '商品链接',
        description: '添加相关商品链接',
        enabled: false,
      },
    ],
  },
};

/**
 * 默认预设（当平台不匹配时使用）
 */
export const DEFAULT_PLATFORM_PRESET: PlatformPreset = PLATFORM_PRESETS.douyin;

/**
 * 获取平台预设配置
 *
 * @param platform 平台类型
 * @returns 平台预设
 */
export function getPlatformPreset(platform: PlatformType | string): PlatformPreset {
  return PLATFORM_PRESETS[platform as PlatformType] || DEFAULT_PLATFORM_PRESET;
}

/**
 * 获取所有可用平台
 *
 * @returns 平台类型数组
 */
export function getAvailablePlatforms(): PlatformType[] {
  return Object.keys(PLATFORM_PRESETS) as PlatformType[];
}

/**
 * 根据平台获取 FFmpeg 输出参数
 *
 * @param platform 平台类型
 * @returns FFmpeg 参数字符串
 */
export function getFFmpegArgs(platform: PlatformType | string): string {
  const preset = getPlatformPreset(platform);
  
  // 从环境变量获取分辨率，优先于平台预设
  const envWidth = process.env.IMAGE_GENERATION_WIDTH;
  const envHeight = process.env.IMAGE_GENERATION_HEIGHT;
  
  // 如果环境变量存在，使用环境变量；否则使用平台预设
  const [width, height] = (envWidth && envHeight) 
    ? [envWidth, envHeight]
    : preset.resolution.split('x');

  return [
    `-vf scale=${width}:${height}`,
    `-r ${preset.fps}`,
    `-c:v ${preset.videoCodec}`,
    `-b:v ${preset.bitrate.video}`,
    `-c:a ${preset.audioCodec}`,
    `-b:a ${preset.bitrate.audio}`,
  ].join(' ');
}

/**
 * 根据平台获取字幕样式参数
 *
 * @param platform 平台类型
 * @returns 字幕样式配置
 */
export function getSubtitleStyle(platform: PlatformType | string): SubtitleStyle {
  return getPlatformPreset(platform).subtitleStyle;
}
