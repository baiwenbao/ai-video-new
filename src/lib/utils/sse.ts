
import type { ReadableStreamDefaultController } from 'stream/web';

export interface ChapterProgressEvent {
  chapterId: string;
  projectId: string;
  status: string;
  currentStep?: string;
  currentScene: number;
  totalScenes: number;
  progress: number;
  error?: string;
  message?: string;
  pendingNarration?: {
    path: string;
    duration: number;
    text: string;
  };
}

export interface VideoProgressEvent {
  taskId: string;
  projectId?: string;
  status: 'pending' | 'processing' | 'completed' | 'error';
  progress: number;
  error?: string;
  message?: string;
}

export interface ParseProgressEvent {
  projectId: string;
  stage: 'idle' | 'parsing_script' | 'splitting' | 'generating_chars' | 'synthesizing' | 'completed' | 'error';
  progress: number;
  message?: string;
  error?: string;
  data?: {
    scenes?: unknown[];
    characters?: unknown[];
  };
}


export interface SSEMessage {
  event?: string;
  data: unknown;
  id?: string;
  retry?: number;
}

export interface ParsedSSEMessage {
  event?: string;
  data?: unknown;
  id?: string;
  retry?: number;
}

export function createSSEEvent(
  event: string | undefined,
  data: unknown,
  id?: string,
  retry?: number
): string {
  let message = '';

  if (id) {
    message += `id: ${id}\n`;
  }

  if (event) {
    message += `event: ${event}\n`;
  }

  if (retry) {
    message += `retry: ${retry}\n`;
  }

  const dataString = typeof data === 'string' ? data : JSON.stringify(data);
  message += `data: ${dataString}\n\n`;

  return message;
}

export function sendSSEEvent(
  controller: ReadableStreamDefaultController<Uint8Array> | null,
  event: string | undefined,
  data: unknown,
  id?: string
): void {
  if (!controller) {
    return;
  }

  try {
    const message = createSSEEvent(event, data, id);
    const encoder = new TextEncoder();
    controller.enqueue(encoder.encode(message));
  } catch (_error) {
    console.error('[SSE] Failed to send event:', _error);
  }
}

export function parseSSEMessage(line: string): ParsedSSEMessage | null {
  if (!line.trim()) {
    return null;
  }

  const result: ParsedSSEMessage = {
    event: undefined,
    data: undefined,
    id: undefined,
    retry: undefined,
  };

  const lines = line.split('\n');

  for (const l of lines) {
    const trimmed = l.trim();

    if (!trimmed) {
      continue;
    }

    if (trimmed.startsWith(':')) {
      continue;
    }

    const colonIndex = trimmed.indexOf(':');
    if (colonIndex === -1) {
      result.data = trimmed;
      continue;
    }

    const field = trimmed.slice(0, colonIndex).trim();
    const value = trimmed.slice(colonIndex + 1).trim();

    switch (field) {
      case 'event':
        result.event = value;
        break;
      case 'data':
        try {
          result.data = JSON.parse(value);
        } catch {
          result.data = value;
        }
        break;
      case 'id':
        result.id = value;
        break;
      case 'retry': {
        const retryNum = parseInt(value, 10);
        if (!isNaN(retryNum)) {
          result.retry = retryNum;
        }
        break; }
      default:
        break;
    }
  }

  return result;
}
