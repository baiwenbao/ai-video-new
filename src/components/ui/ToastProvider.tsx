'use client';

import { useEffect } from 'react';
import { ToastProvider, useToast, setGlobalToastRef } from '@/components/ui/Toast';

function ToastInitializer() {
  const toast = useToast();
  
  useEffect(() => {
    // 将 toast 暴露到全局 window 对象
    setGlobalToastRef(toast);
    (window as typeof window & { toast: typeof toast }).toast = toast;
  }, [toast]);

  return null;
}

interface ProvidersProps {
  children: React.ReactNode;
}

export function Providers({ children }: ProvidersProps) {
  return (
    <ToastProvider>
      <ToastInitializer />
      {children}
    </ToastProvider>
  );
}
