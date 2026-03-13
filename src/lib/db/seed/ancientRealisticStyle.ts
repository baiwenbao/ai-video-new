
/**
 * 专门针对"人物写实 + 玄幻古装"的风格
 * 适合：主角肖像图、人物特写、情感戏、人物关系图等
 */
type StyleInput = {
  name: string;
  description: string;
  category: 'anime' | 'comic' | 'realistic' | 'watercolor' | 'oil_painting' | 'sketch';
  promptConfig: {
    positive: string;
    negative: string;
  };
  isDefault: boolean;
};

// IStyle includes Mongoose Document fields, using simpler type
const STYLE: StyleInput = {
  name: '古韵写实风格',
  description: '人物写实+玄幻古装，适合主角肖像、人物特写、情感戏。人物细节精细，如真人生动，保持古装仙侠氛围',
  category: 'realistic',
  promptConfig: {
    positive:
      'realistic portrait photography, detailed facial features, expressive eyes, ancient Chinese costume, hanfu, flowing robes, intricate embroidery, silk fabric texture, soft studio lighting, high resolution, photorealistic, depth of field, elegant posture, mystical atmosphere',
    negative:
      'cartoon, anime, manga, sketch, painting style, abstract, blurry, distortion, low quality, modern clothing, western costume'
  },
  isDefault: false,
};

async function seedStyle(db: import('mongodb').Db) {
  const collection = db.collection('styles');

  const existing = await collection.findOne({ name: STYLE.name });
  if (existing) {
    console.log(`  [Skip] ${STYLE.name} already exists`);
    return { created: 0, skipped: 1 };
  }

  const result = await collection.insertOne(STYLE);
  console.log(`  [Created] ${STYLE.name} (ID: ${result.insertedId})`);
  return { created: 1, skipped: 0 };
}

// 如果直接运行此文件
if (require.main === module) {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const mongoose = require('mongoose');

  const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/pasai';

  mongoose
    .connect(MONGODB_URI)
    .then(async () => {
      console.log('Connected to MongoDB, seeding style...\n');
      const db = mongoose.connection.db;

      const result = await seedStyle(db);

      console.log(`\n[Style] Ancient Realistic style seeded: ${result.created} created, ${result.skipped} skipped`);
      process.exit(0);
    })
    .catch((error: unknown) => {
      console.error('[Error] Failed to seed style:', error);
      process.exit(1);
    });
}

export { seedStyle, STYLE };
