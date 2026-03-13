import { NextResponse } from 'next/server';

export async function GET() {
  return NextResponse.json({
    env: {
      VOLCENGINE_TTS_APP_ID: process.env.VOLCENGINE_TTS_APP_ID ? 'set' : 'undefined',
      VOLCENGINE_TTS_ACCESS_KEY: process.env.VOLCENGINE_TTS_ACCESS_KEY ? 'set' : 'undefined',
      VOLCENGINE_TTS_RESOURCE_ID: process.env.VOLCENGINE_TTS_RESOURCE_ID || 'default',
      VOLCENGINE_TTS_NARRATION_VOICE: process.env.VOLCENGINE_TTS_NARRATION_VOICE || 'default',
    },
  });
}
