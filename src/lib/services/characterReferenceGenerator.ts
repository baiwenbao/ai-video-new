import { generateImage } from '@/lib/volcengine/image';
import { saveImage } from '@/lib/services/storage';
import { getStylePromptConfig } from '@/lib/services/styleService';
import { buildCharacterPrompt, buildNegativePrompt } from '@/lib/volcengine/prompts/structuredImagePrompt';
import type { CharacterProfile, CharacterReferenceImage } from '@/types';

/**
 * 从角色 Profile 构建结构化提示词
 */
function buildStructuredCharacterPrompt(
  character: CharacterProfile,
  styleConfig: { name: string; positive: string }
) {
  const traits = character.visual.traits;

  // 解析 basePrompt 提取关键信息（增强版 - 支持更丰富的描述）
  // basePrompt 格式示例："顾家验灵长老，中年男性，身材高大挺拔。面容严肃，方脸阔口，留有胡须，眼神锐利如鹰。
  //                      黑色长发束成发髻，鬓角微白。身着深紫色长老道袍，衣襟绣有云纹。
  //                      手持验灵玉璧，腰间挂青色玉佩，脚穿黑色布鞋。气质威严，不怒自威。"
  const basePrompt = character.visual.basePrompt;

  // 1. 提取主体（身份 + 年龄 + 性别）
  // 匹配模式："XX 长老，中年男性" 或 "XX，青年女性"
  const subjectMatch = basePrompt.match(/^([^{，,}]+?[青年少男女][子性][^{，,.}]*?)/);
  let subject = subjectMatch ? subjectMatch[0].trim() : basePrompt.split(/[,.]/)[0];

  // 角色类型描述词
  const rolePromptMap: Record<string, string> = {
    protagonist: '主角形象，生动鲜明，个性突出',
    major: '重要角色，形象鲜明',
    minor: '配角形象',
    narrator: '旁白角色',
  };
  const rolePrompt = rolePromptMap[character.metadata.type] || '';
  subject = `${subject}，${rolePrompt}`;

  // 2. 提取体型描述（预留字段，当前不使用）
  const bodyPatterns = ['身材', '体型', '身形', '体格'];
  for (const pattern of bodyPatterns) {
    const match = basePrompt.match(new RegExp(`[^,.,]*${pattern}[^,.,]*`, 'g'));
    if (match) {
      // bodyType 已提取，预留字段
      break;
    }
  }

  // 3. 提取面容特征（查找描述面容、眼睛、眉毛的部分）
  const facialKeywords = ['面容', '脸', '眼眸', '眼睛', '眉', '鼻梁', '五官', '眼神'];
  let facialFeatures = '';
  for (const keyword of facialKeywords) {
    const match = basePrompt.match(new RegExp(`[^,.,]*${keyword}[^,.,]*`, 'g'));
    if (match) {
      facialFeatures = match.join('，');
      break;
    }
  }
  facialFeatures = facialFeatures || traits.appearance || subject;

  // 4. 提取发型（查找描述头发的部分）
  const hairstyleKeywords = ['发', '鬓', '辫', '髻', '刘海'];
  let hairstyle = '';
  for (const keyword of hairstyleKeywords) {
    const match = basePrompt.match(new RegExp(`[^,.,]*${keyword}[^,.,]*`, 'g'));
    if (match) {
      hairstyle = match.join('，');
      break;
    }
  }
  // 如果还是没找到，使用默认值
  if (!hairstyle) {
    hairstyle = '符合角色身份的发式';
  }

  // 5. 提取服装（查找描述服装的部分）
  const outfitKeywords = ['穿', '着', '袍', '衣', '衫', '裙', '装', '戴', '佩', '袖', '襟', '裳'];
  let outfit = '';
  for (const keyword of outfitKeywords) {
    const match = basePrompt.match(new RegExp(`[^,.,]*${keyword}[^,.,]*`, 'g'));
    if (match) {
      outfit = match.join('，');
      break;
    }
  }
  outfit = outfit || '符合角色身份的服装';

  // 6. 提取配饰（查找描述配饰的部分）
  const accessoryKeywords = ['手持', '腰', '佩', '戴', '挂', '镯', '簪', '冠', '履', '鞋', '靴'];
  let accessories = '';
  for (const keyword of accessoryKeywords) {
    const match = basePrompt.match(new RegExp(`[^,.,]*${keyword}[^,.,]*`, 'g'));
    if (match) {
      accessories = match.join('，');
      break;
    }
  }

  // 7. 提取气质/表情
  const temperamentKeywords = ['气质', '神情', '表情', '神态', '气场'];
  let expression = '';
  for (const keyword of temperamentKeywords) {
    const match = basePrompt.match(new RegExp(`[^,.,]*${keyword}[^,.,]*`, 'g'));
    if (match) {
      expression = match.join('，');
      break;
    }
  }
  if (!expression && traits.temperament && traits.temperament !== '未知') {
    expression = `表情符合${traits.temperament}气质`;
  }
  expression = expression || '自然表情';

  return {
    subject,
    facialFeatures,
    hairstyle,
    outfit,
    accessories: accessories || undefined,
    pose: '正面肖像，直立',
    expression,
    style: `${styleConfig.name}，赛璐璐上色`,
    quality: '高清细节，专业摄影，8K 分辨率，精细线条',
    lighting: '柔和正面光，清晰面部特征，均匀光照',
    composition: '半身像或全身像，居中构图，纯色或简单背景',
  };
}

export async function generateCharacterReferenceImages(
  character: CharacterProfile,
  projectId: string,
  styleId?: string
): Promise<CharacterReferenceImage[]> {
  const styleConfig = getStylePromptConfig(styleId);

  const referenceImages: CharacterReferenceImage[] = [];

  // 使用结构化提示词
  const structuredPrompt = buildStructuredCharacterPrompt(character, styleConfig);
  const primaryPrompt = buildCharacterPrompt(structuredPrompt);
  
  // 生成针对性的负面提示词
  const negativePrompt = buildNegativePrompt(styleConfig.negative, {
    forCharacter: true,
    extraKeywords: ['多人', '群体', '背景人物'], // 角色参考图应该是单人肖像
  });

  const primaryResult = await generateImage({
    prompt: primaryPrompt,
    width: 512,
    height: 512,
    seed: Math.floor(Math.random() * 1000000),
    responseFormat: 'b64_json',
    negativePrompt,
  });

  if (primaryResult.success && primaryResult.data) {
    const imageData = primaryResult.data.imageData;
    if (imageData) {
      const filename = `character_${character.name}_primary_${Date.now()}.png`;
      const saveResult = await saveImage(
        projectId,
        filename,
        Buffer.from(imageData, 'base64')
      );

      if (saveResult.success && saveResult.url) {
        referenceImages.push({
          id: `ref_${character.name}_1`,
          source: 'generated',
          url: saveResult.url as string,
          isPrimary: true,
          description: `${character.name}标准形象`,
          seed: primaryResult.data.seed,
          createdAt: new Date(),
        });
      }
    }
  }

  return referenceImages;
}
