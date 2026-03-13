import { NextResponse } from 'next/server';
import { synthesizeNarrationsBatch } from '@/lib/volcengine/batch-tts';

/**
 * 测试 synthesizeNarrationsBatch 函数
 */
export async function POST() {
  console.log('[Test Synthesize] 开始调用 synthesizeNarrationsBatch...');
  
  const result = await synthesizeNarrationsBatch(
    [
      {
        id: 'test_1',
        text: '青云城，顾家祠堂。',
        voiceType: 'zh_female_zhixingnvsheng_mars_bigtts',
      }
    ],
    {
      voiceType: 'zh_female_zhixingnvsheng_mars_bigtts',
      projectId: 'test-project',
    }
  );
  
  console.log('[Test Synthesize] 结果:', result);
  
  if (result.success) {
    return NextResponse.json({
      success: true,
      message: 'TTS 调用成功',
      data: {
        duration: result.data?.duration,
        filePath: result.data?.filePath,
      }
    });
  } else {
    return NextResponse.json({
      success: false,
      error: result.error,
    }, { status: 500 });
  }
}
