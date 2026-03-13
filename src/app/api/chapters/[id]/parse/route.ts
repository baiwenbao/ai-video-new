import { NextRequest } from 'next/server';
import { parseChapter } from '@/lib/services/chapterProcessor';
import { connectDB } from '@/lib/db/mongoose';
import * as fs from 'fs';
import * as path from 'path';

export const maxDuration = 300;

function logToFile(message: string) {
  const logFile = path.join(process.cwd(), 'parse-api.log');
  const timestamp = new Date().toISOString();
  fs.appendFileSync(logFile, `[${timestamp}] ${message}\n`);
  console.log(message);
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  logToFile(`[parse] Request received`);

  try {
    const { id: chapterId } = await params;
    const body = await request.json();
    const { projectId } = body;

    logToFile(`[parse] project=${projectId}, chapter=${chapterId}`);

    if (!projectId) {
      return new Response(JSON.stringify({ success: false, error: '缺少 projectId' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    const encoder = new TextEncoder();

    const stream = new ReadableStream({
      async start(controller) {
        const sendEvent = (event: string, data: any) => {
          controller.enqueue(encoder.encode(`event: ${event}\n`));
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
        };

        const onProgress = (message: string) => {
          sendEvent('progress', { message });
        };

        try {
          await connectDB();
          onProgress('数据库连接成功，开始初始化处理链...');
          logToFile(`[parse] Starting parse for project=${projectId}, chapter=${chapterId}`);

          const result = await parseChapter(projectId, chapterId, onProgress);

          if (!result.success) {
            logToFile(`[parse] Failed: ${result.error}`);
            sendEvent('error', { success: false, error: result.error });
            controller.close();
            return;
          }

          logToFile(`[parse] Success: ${result.data?.scenes?.length} scenes, ${result.data?.newCharacterNames?.length} new characters`);
          sendEvent('complete', { success: true, data: result.data });
          controller.close();
        } catch (error) {
          logToFile(`[parse] Error: ${error instanceof Error ? error.message : String(error)}`);
          sendEvent('error', { success: false, error: error instanceof Error ? error.message : '解析章节失败' });
          controller.close();
        }
      }
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache, no-transform',
        'Connection': 'keep-alive',
        'X-Accel-Buffering': 'no',
      },
    });

  } catch (error) {
    return new Response(JSON.stringify({ success: false, error: error instanceof Error ? error.message : '解析失败' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}
