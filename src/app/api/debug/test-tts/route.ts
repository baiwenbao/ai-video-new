import { NextResponse } from 'next/server';
import axios from 'axios';

/**
 * 测试 TTS API 调用 - 模拟 batch-tts 的请求
 */
export async function POST(_request: Request) {
  try {
    const appId = process.env.VOLCENGINE_TTS_APP_ID;
    const accessKey = process.env.VOLCENGINE_TTS_ACCESS_KEY;
    const resourceId = process.env.VOLCENGINE_TTS_RESOURCE_ID || 'seed-tts-1.0';
    
    console.log('[TTS Test] 环境变量:', {
      appId: appId ? 'set (' + appId + ')' : 'undefined',
      accessKey: accessKey ? 'set (' + accessKey?.substring(0, 10) + '...)' : 'undefined',
      resourceId,
    });
    
    const requestBody = {
      user: { uid: 'user_id' },
      req_params: {
        text: '你好，这是一个测试。',
        speaker: 'zh_female_zhixingnvsheng_mars_bigtts',
        audio_params: {
          format: 'mp3',
          sample_rate: 24000,
          speech_rate: 0,
          loudness_rate: 0,
          enable_timestamp: true,
        },
      },
    };
    
    console.log('[TTS Test] 发送请求...');
    
    const response = await axios.post(
      'https://openspeech.bytedance.com/api/v3/tts/unidirectional',
      requestBody,
      {
        headers: {
          'Content-Type': 'application/json',
          'X-Api-App-Id': appId || '',
          'X-Api-Access-Key': accessKey || '',
          'X-Api-Resource-Id': resourceId,
          'X-Api-Request-Id': `test-${Date.now()}`,
        },
        timeout: 30000,
        responseType: 'arraybuffer',
      }
    );
    
    console.log('[TTS Test] HTTP 状态:', response.status);
    
    const responseText = Buffer.from(response.data as ArrayBuffer).toString('utf-8');
    const firstChunk = responseText.substring(0, 300);
    console.log('[TTS Test] 完整响应:', firstChunk);
    
    // 解析第一个 JSON 对象
    const jsonMatch = responseText.match(/\{[^{}]*\}/);
    if (jsonMatch) {
      try {
        const data = JSON.parse(jsonMatch[0]);
        console.log('[TTS Test] 解析结果:', data);
        if (data.code === 55000000) {
          return NextResponse.json({
            success: false,
            error: '认证失败：app key not found',
            code: data.code,
            message: data.message,
            debug: {
              appId: appId ? 'set' : 'undefined',
              accessKey: accessKey ? 'set' : 'undefined',
            }
          }, { status: 500 });
        }
      } catch (e) {
        console.error('[TTS Test] JSON 解析失败:', e);
      }
    }
    
    if (response.status === 200 && responseText.includes('"code":0')) {
      return NextResponse.json({
        success: true,
        message: 'TTS 调用成功',
        responsePreview: firstChunk,
      });
    } else {
      return NextResponse.json({
        success: false,
        error: 'TTS 调用失败',
        status: response.status,
        response: firstChunk,
      }, { status: 500 });
    }
  } catch (error: any) {
    console.error('[TTS Test] 错误:', error.message);
    if (error.response) {
      const errorText = Buffer.from(error.response.data as ArrayBuffer).toString('utf-8');
      console.error('[TTS Test] 错误响应:', errorText);
      return NextResponse.json({
        success: false,
        error: error.message,
        response: errorText.substring(0, 200),
      }, { status: 500 });
    }
    return NextResponse.json({
      success: false,
      error: error.message,
    }, { status: 500 });
  }
}
