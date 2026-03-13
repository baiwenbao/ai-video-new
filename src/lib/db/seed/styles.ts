import { styleRepository } from '../repositories/StyleRepository';

const defaultStyles = [
  {
    name: '韩漫厚涂风',
    description: '韩漫 Webtoon 风格，光影对比强烈，色彩饱和度高，适合爽文、复仇、逆袭题材（爆款首选）',
    category: 'manhwa' as const,
    isDefault: true,
    promptConfig: {
      positive: `
        韩漫厚涂风格，Webtoon 美学
        戏剧性光影，强烈明暗对比，高饱和度色彩
        人物立体感强，2.5D 视觉效果
        电影级构图，精细角色设计
        8K 品质，杰作，爽文氛围
      `.trim(),
      negative: `
        真实照片，3D 渲染，低质量
        模糊，变形，扭曲，肢体扭曲
        面部不对称，比例失调
        暗淡色彩，低对比度，平涂
        水印，签名，文字，边框
        日系赛璐璐，平涂风格
      `.trim(),
    },
  },
  {
    name: '日系赛璐璐',
    description: '典型日本动画风格，线条清晰，色彩平涂，适合恋爱、日常、轻小说改编',
    category: 'anime' as const,
    isDefault: false,
    promptConfig: {
      positive: `
        日系动画风格，赛璐璐上色
        线条清晰简洁，色彩平涂，高饱和度
        大眼睛，精致五官，日系审美
        工作室吉卜力风格，精细背景
        8K 品质，杰作，专业级
      `.trim(),
      negative: `
        真实照片，3D 渲染，厚涂风格
        模糊，低质量，变形，扭曲
        肢体扭曲，比例失调
        暗淡色彩，过曝，欠曝
        水印，签名，文字，边框
        韩漫风格，美漫风格
      `.trim(),
    },
  },
  {
    name: '国漫玄幻风',
    description: '中国仙侠玄幻风格，古风服饰 + 现代审美，特效华丽，适合修仙、玄幻题材（付费率高）',
    category: 'xianxia' as const,
    isDefault: false,
    promptConfig: {
      positive: `
        国漫玄幻风格，中国仙侠美学
        古风汉服，华丽服饰，精致铠甲武器
        魔法特效，剑气，阵法，法宝
        飘逸氛围，仙气缭绕
        电影级光影，史诗级构图
        8K 品质，杰作，修仙氛围
      `.trim(),
      negative: `
        真实照片，3D 渲染，现代服装
        模糊，低质量，变形，扭曲
        肢体扭曲，比例失调
        暗淡色彩，低对比度
        水印，签名，文字，边框
        日系风格，韩漫风格
      `.trim(),
    },
  },
  {
    name: '新国潮韩漫风',
    description: '韩漫厚涂 + 中国水墨元素 + 现代色彩，差异化风格，适合打造 IP 记忆点',
    category: 'new_chinese' as const,
    isDefault: false,
    promptConfig: {
      positive: `
        新国潮风格，韩漫厚涂 + 中国水墨融合
        戏剧性光影，强烈明暗对比
        水墨笔触元素，现代高饱和色彩
        古风服饰，现代审美
        电影级构图，艺术感强烈
        8K 品质，杰作，独特风格
      `.trim(),
      negative: `
        真实照片，3D 渲染，纯日系
        模糊，低质量，变形，扭曲
        肢体扭曲，比例失调
        暗淡色彩，低对比度，平涂
        水印，签名，文字，边框
        传统水墨，过于写实
      `.trim(),
    },
  },
  {
    name: '美漫风格',
    description: '美国漫画风格，强烈的对比度和动态构图',
    category: 'comic' as const,
    isDefault: false,
    promptConfig: {
      positive: `
        美漫风格，美式漫画美学
        粗线条轮廓，强烈对比度
        动态构图，鲜艳色彩
        超级英雄风格，力量感
        8K 品质，杰作
      `.trim(),
      negative: `
        日系动画，水彩，柔和阴影
        模糊，低质量，变形
        肢体扭曲，比例失调
        暗淡色彩，低对比度
        水印，签名，文字，边框
      `.trim(),
    },
  },
  {
    name: '写实风格',
    description: '逼真的写实绘画风格',
    category: 'realistic' as const,
    isDefault: false,
    promptConfig: {
      positive: `
        照片级写实风格，精细细节
        自然光影，高质量
        8K 分辨率，专业摄影质感
        真实质感，电影级
      `.trim(),
      negative: `
        动漫，卡通，插画
        低质量，模糊，3D 渲染
        肢体扭曲，比例失调
        水印，签名，文字，边框
      `.trim(),
    },
  },
];

export async function seedDefaultStyles() {
  const count = await styleRepository.count();
  
  if (count > 0) {
    console.log('[Style] Default styles already exist, skipping seed');
    return;
  }

  console.log('[Style] Seeding default styles...');
  
  for (const styleData of defaultStyles) {
    await styleRepository.create(styleData);
  }
  
  console.log('[Style] Default styles seeded successfully');
}
