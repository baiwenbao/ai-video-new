
import { useState, useEffect, useCallback, useRef } from 'react';
import type { ChapterProgressEvent } from '@/lib/utils/sse';

export function useChapterStream(chapterId: string | null, enabled: boolean = true) {
  const [data, setData] = useState<ChapterProgressEvent | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const eventSourceRef = useRef<EventSource | null>(null);

  const connect = useCallback(() => {
    if (!chapterId || !enabled) {
      return;
    }

    if (eventSourceRef.current) {
      eventSourceRef.current.close();
    }

    const eventSource = new EventSource(`/api/chapters/${chapterId}/stream`);
    eventSourceRef.current = eventSource;

    eventSource.addEventListener('open', () => {
      setIsConnected(true);
      setError(null);
    });

    eventSource.addEventListener('progress', (event) => {
      try {
        const progressEvent: ChapterProgressEvent = JSON.parse(event.data);
        setData(progressEvent);
      } catch {
        console.error('[useChapterStream] Failed to parse progress event:', event.data);
      }
    });

    eventSource.addEventListener('error', (event) => {
      console.error('[useChapterStream] Connection error:', event);
      setIsConnected(false);
      setError('连接已被中断或遇到错误');

      if (eventSource.readyState === EventSource.CLOSED) {
        eventSourceRef.current = null;
      }
    });

    return () => {
      eventSource.close();
    };
  }, [chapterId, enabled]);

  const disconnect = useCallback(() => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
      eventSourceRef.current = null;
    }
    setIsConnected(false);
  }, []);

  useEffect(() => {
    const cleanup = connect();

    return () => {
      cleanup?.();
      disconnect();
    };
  }, [connect, disconnect]);

  return {
    data,
    isConnected,
    error,
    disconnect,
  };
}
