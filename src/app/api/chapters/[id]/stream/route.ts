import { NextRequest } from 'next/server';
import { connectDB } from '@/lib/db/mongoose';
import { Project } from '@/lib/db/models/Project';
import { createSSEEvent } from '@/lib/utils/sse';
import type { ChapterProgressEvent } from '@/lib/utils/sse';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

interface RouteParams {
  params: Promise<{ id: string }>;
}

interface ChapterWithProgress {
  id: string;
  status?: string;
  processingProgress?: { currentScene?: number; totalScenes?: number };
  scenes?: unknown[];
  pendingNarration?: ChapterProgressEvent['pendingNarration'];
}

export async function GET(request: NextRequest, { params }: RouteParams) {
  const { id: chapterId } = await params;

  const encoder = new TextEncoder();
  let closed = false;
  let lastStatus: string | undefined;
  let intervalId: NodeJS.Timeout | null = null;

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        await connectDB();

        const sendProgress = async () => {
          if (closed) return;

          const project = await Project.findOne(
            { 'chapters.id': chapterId },
            { _id: 1, 'chapters.$': 1 }
          ).lean();

          if (!project) {
            if (!closed) {
              controller.enqueue(encoder.encode(createSSEEvent('error', { error: 'Chapter not found' })));
              controller.close();
              closed = true;
            }
            return;
          }

          const projectId = project._id.toString();
          const chapter = (project.chapters?.[0] as ChapterWithProgress | undefined);

          if (!chapter) return;

          const event: ChapterProgressEvent = {
            chapterId,
            projectId,
            status: chapter.status || 'pending',
            currentScene: chapter.processingProgress?.currentScene || 0,
            totalScenes: chapter.processingProgress?.totalScenes || chapter.scenes?.length || 0,
            progress: calculateProgress(chapter.status),
            pendingNarration: chapter.pendingNarration,
          };

          // Only send if status changed or every 2 seconds for heartbeat
          const shouldSend = lastStatus !== chapter.status || Date.now() % 2000 < 1000;
          lastStatus = chapter.status;

          if (shouldSend && !closed) {
            try {
              controller.enqueue(encoder.encode(createSSEEvent('progress', event)));
            } catch {
              closed = true;
              if (intervalId) clearInterval(intervalId);
            }
          }

          // Close if completed or error
          if (chapter.status === 'completed' || chapter.status === 'error') {
            closed = true;
            if (intervalId) clearInterval(intervalId);
            try {
              controller.close();
            } catch {
              // Ignore
            }
          }
        };

        // Send initial state
        await sendProgress();

        // Poll every 500ms
        intervalId = setInterval(sendProgress, 500);

        // Handle client disconnect
        request.signal.addEventListener('abort', () => {
          closed = true;
          if (intervalId) clearInterval(intervalId);
          try {
            controller.close();
          } catch {
            // Ignore
          }
        });
      } catch (error) {
        console.error('[Stream] Error:', error);
        if (!closed) {
          try {
            controller.enqueue(encoder.encode(createSSEEvent('error', { error: 'Failed to start stream' })));
          } catch {
            // Ignore
          }
          closed = true;
          if (intervalId) clearInterval(intervalId);
          controller.close();
        }
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    },
  });
}

function calculateProgress(status?: string): number {
  const steps = [
    'pending',
    'parsing',
    'parsed',
    'characters_generating',
    'environment_generating',
    'characters_ready',
    'characters_confirmed',
    'audio_generating',
    'audio_pending',
    'audio_confirmed',
    'scenes_generating',
    'scenes_pending',
    'scenes_confirmed',
    'timeline_generating',
    'completed',
  ];

  const index = steps.indexOf(status || 'pending');
  return index >= 0 ? Math.round((index / (steps.length - 1)) * 100) : 0;
}
