import { useEffect, useState, useCallback } from 'react';
import type { VideoProgressEvent } from '@/lib/utils/sse';


const GENESIS_API = (taskId: string) => `/api/generate/stream?taskId=${taskId}`;

export function useGlobalStream(
  taskId: string | null,
  enabled: boolean = true
) {
  const [data, setData] = useState<VideoProgressEvent | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [es, setEs] = useState<EventSource | null>(null);

  const disconnect = useCallback(() => {
    if (es) {
      es.close();
      setEs(null);
      setIsConnected(false);
    }
  }, [es]);

  useEffect(() => {
    if (!taskId || !enabled) {
      disconnect();
      setData(null);
      return;
    }

    const eventSource = new EventSource(GENESIS_API(taskId));

    setEs(eventSource);
    setIsConnected(true);

    const handleProgress = (event: MessageEvent) => {
      try {
        const parsed: VideoProgressEvent = JSON.parse(event.data);
        setData(parsed);
      } catch {
        // 忽略解析错误
      }
    }

    eventSource.addEventListener('progress', handleProgress);

    eventSource.onerror = () => {
      setIsConnected(false);
      disconnect();
    };

    return () => {
      eventSource.removeEventListener('progress', handleProgress);
      eventSource.close();
    };
  }, [taskId, enabled, disconnect]);

  return { data, isConnected, disconnect };
}
