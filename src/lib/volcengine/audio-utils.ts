/**
 * 估算文本朗读时长（毫秒）
 * 基于中文字符和其他字符的语速差异
 */
export function estimateTextDuration(text: string): number {
  const charCount = text.length;
  const chineseChars = (text.match(/[\u4e00-\u9fa5]/g) || []).length;
  const otherChars = charCount - chineseChars;
  
  // 中文约 150ms/字，其他约 80ms/字符
  const chineseDuration = chineseChars * 150;
  const otherDuration = otherChars * 80;
  
  return chineseDuration + otherDuration;
}
