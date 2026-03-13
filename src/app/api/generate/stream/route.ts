
import { NextRequest } from 'next/server';
import { projectRepository } from '@/lib/db/repositories';
import { createSSEEvent, type VideoProgressEvent } from '@/lib/utils/sse';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const POLL_INTERVAL_MS = 2000;
const CONNECTION_TIMEOUT_MS = 10 * 60 * 1000; // 10 minutes

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const taskId = searchParams.get('taskId');

  if (!taskId) {
    return new Response(JSON.stringify({ success: false, error: 'Missing taskId parameter' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const encoder = new TextEncoder();
  let previousProgress: number = -1;
  let previousStatus: string = '';
  let connectionTimedOut = false;

  const stream = new ReadableStream({
    async start(controller) {
      const heartbeatId = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(': heartbeat\n\n'));
        } catch {
          clearInterval(heartbeatId);
        }
      }, 30000); // 30 second heartbeat

      const timeoutId = setTimeout(() => {
        connectionTimedOut = true;
        clearInterval(heartbeatId);
        try {
          controller.close();
        } catch {
          // Ignore
        }
      }, CONNECTION_TIMEOUT_MS);

      const poll = async () => {
        while (!connectionTimedOut) {
          try {
            const project = await projectRepository.findByTaskId(taskId);
            if (!project) {
              // Project not found, send final error event and close
              const errorEvent: VideoProgressEvent = {
                taskId,
                status: 'error',
                progress: 0,
                error: 'Project not found',
              };
              controller.enqueue(encoder.encode(createSSEEvent('progress', errorEvent)));
              clearInterval(heartbeatId);
              clearTimeout(timeoutId);
              controller.close();
              return;
            }

            const videoTask = project.output?.videoTask;
            if (!videoTask || videoTask.taskId !== taskId) {
              clearInterval(heartbeatId);
              clearTimeout(timeoutId);
              controller.close();
              return;
            }

            const progress = videoTask.progress ?? 0;
            const status = videoTask.status;

            if (progress !== previousProgress || status !== previousStatus) {
              previousProgress = progress;
              previousStatus = status;

              const event: VideoProgressEvent = {
                projectId: String(project._id),
                taskId,
                status,
                progress,
                error: videoTask.error,
                message: status === 'completed' 
                  ? '视频生成完成' 
                  : status === 'error' 
                    ? '生成失败' 
                    : undefined,
              };

              controller.enqueue(encoder.encode(createSSEEvent('progress', event)));

              if (status === 'completed' || status === 'error') {
                clearInterval(heartbeatId);
                clearTimeout(timeoutId);
                controller.close();
                return;
              }
            }
          } catch (error) {
            console.error('[SSE] Poll error for task:', taskId, error);
            controller.enqueue(encoder.encode(': poll-error\n\n'));
          }

          await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
        }
      };

      poll().catch((error) => {
        console.error('[SSE] Poll error for task:', taskId, error);
        clearInterval(heartbeatId);
        clearTimeout(timeoutId);
        try {
          controller.close();
        } catch {
          // Ignore
        }
      });

      request.signal.addEventListener('abort', () => {
        connectionTimedOut = true;
        clearInterval(heartbeatId);
        clearTimeout(timeoutId);
        try {
          controller.close();
        } catch {
          // Ignore
        }
      });
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      'Connection': 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
}
