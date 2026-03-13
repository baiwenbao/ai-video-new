import { styleRepository } from '../repositories/StyleRepository';

interface CreateStyleInput {
  name: string;
  description: string;
  category: 'anime' | 'comic' | 'realistic' | 'watercolor' | 'oil_painting' | 'sketch';
  isDefault?: boolean;
  promptConfig: {
    positive: string;
    negative?: string;
    seed?: number;
    guidanceScale?: number;
  };
}

const xuanhuanStyles: CreateStyleInput[] = [
  {
    name: '水墨仙侠风格',
    description: '中国水墨画风格，适合仙侠、古风玄幻。意境深远，道韵浓厚，云雾缭绕，体现东方美学',
    category: 'watercolor',
    isDefault: false,
    promptConfig: {
      positive: 'Chinese ink painting style, traditional ink wash, ethereal atmosphere, misty mountains, daoist cultivation, flowing robes, ancient chinese architecture, calligraphy aesthetic, serene and mystical',
      negative: 'anime, cartoon, bright colors, harsh lines, modern, 3d render, photograph',
    },
  },
  {
    name: '油画史诗风格',
    description: '古典油画质感，适合史诗玄幻、西方奇幻。厚重壮阔，色彩浓郁，适合大场面和史诗对决',
    category: 'oil_painting',
    isDefault: false,
    promptConfig: {
      positive: 'classical oil painting, epic scale, rich and dramatic colors, masterpiece art, fantasy epic, grand battles, mythological atmosphere, detailed composition, cinematic lighting, renaissance style',
      negative: 'anime, cartoon, sketch, digital flat, light pastel colors, minimalist',
    },
  },
  {
    name: '写实修真风格',
    description: '高精度写实风格，适合都市玄幻、修仙文。真实感强，环境细节丰富，适合现代背景的玄幻故事',
    category: 'realistic',
    isDefault: false,
    promptConfig: {
      positive: 'hyper-realistic, photorealistic, cinematic quality, detailed textures, dramatic lighting, modern cultivation, urban fantasy, natural environment, 8k resolution, professional photography style',
      negative: 'anime, cartoon, illustration, watercolor, sketch, low quality, blurry',
    },
  },
  {
    name: '彩铅古风风格',
    description: '彩铅手绘风格，适合言情玄幻、轻玄幻。温馨柔和，适合情感线丰富的玄幻故事',
    category: 'sketch',
    isDefault: false,
    promptConfig: {
      positive: 'colored pencil art, soft pastel colors, hand-drawn illustration, gentle lighting, romantic atmosphere, delicate details, warm and cozy, fantasy romance, whimsical and dreamy',
      negative: 'dark, harsh, anime, 3d render, photograph, high contrast, heavy shading',
    },
  },
  {
    name: '工笔重彩风格',
    description: '中国传统工笔画风格，适合宫廷玄幻、神话传说。线条精细，色彩华丽，适合古代宫廷和神话场景',
    category: 'watercolor',
    isDefault: false,
    promptConfig: {
      positive: 'Chinese Gongbi painting, meticulous brushwork, vibrant and rich colors, intricate details, imperial palace, mythological creatures, traditional chinese art, palace life, ornate decoration, ancient elegance',
      negative: 'anime, sketch, minimalist, western style, 3d render, photograph',
    },
  },
];

export async function seedXuanhuanStyles() {
  console.log('[Style] Seeding xuanhuan (fantasy) styles...');

  const existingStyles = await styleRepository.findAll();
  const existingNames = new Set(existingStyles.map(s => s.name));

  let createdCount = 0;
  let skippedCount = 0;

  for (const styleData of xuanhuanStyles) {
    if (existingNames.has(styleData.name)) {
      console.log(`[Style] Style "${styleData.name}" already exists, skipping`);
      skippedCount++;
      continue;
    }

    await styleRepository.create(styleData);
    console.log(`[Style] Created style: ${styleData.name}`);
    createdCount++;
  }

  console.log(`[Style] Xuanhuan styles seeded: ${createdCount} created, ${skippedCount} skipped`);
  return { created: createdCount, skipped: skippedCount };
}

// 如果直接运行此文件
// 如果直接运行此文件
if (require.main === module) {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const mongoose = require('mongoose');
  const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/pasai';

  async function run() {
    try {
      await mongoose.connect(MONGODB_URI);
      await seedXuanhuanStyles();
      process.exit(0);
    } catch (error) {
      console.error('[Style] Error seeding xuanhuan styles:', error);
      process.exit(1);
    }
  }

  run();
}
