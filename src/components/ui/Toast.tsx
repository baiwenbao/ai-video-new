'use client';

import { createContext, useContext, useState, useCallback, ReactNode } from 'react';

// 类型定义
export type ToastType = 'success' | 'error' | 'warning' | 'info';

export interface ToastMessage {
  id: string;
  type: ToastType;
  message: string;
  duration?: number;
}

interface ToastContextType {
  toast: (type: ToastType, message: string, duration?: number) => void;
  success: (message: string, duration?: number) => void;
  error: (message: string, duration?: number) => void;
  warning: (message: string, duration?: number) => void;
  info: (message: string, duration?: number) => void;
}

interface ToastProviderProps {
  children: ReactNode;
}

// Toast 样式配置
const TOAST_STYLES: Record<ToastType, { bg: string; border: string; color: string; icon: string }> = {
  success: {
    bg: 'rgba(52, 199, 89, 0.1)',
    border: 'rgba(52, 199, 89, 0.3)',
    color: '#34c759',
    icon: '✓',
  },
  error: {
    bg: 'rgba(255, 69, 58, 0.1)',
    border: 'rgba(255, 69, 58, 0.3)',
    color: '#ff453a',
    icon: '✕',
  },
  warning: {
    bg: 'rgba(255, 204, 0, 0.1)',
    border: 'rgba(255, 204, 0, 0.3)',
    color: '#ffcc00',
    icon: '⚠',
  },
  info: {
    bg: 'rgba(59, 130, 246, 0.1)',
    border: 'rgba(59, 130, 246, 0.3)',
    color: '#3b82f6',
    icon: 'ℹ',
  },
};

// 创建 Context
const ToastContext = createContext<ToastContextType | undefined>(undefined);

// Toast Provider 组件
export function ToastProvider({ children }: ToastProviderProps) {
  const [currentToast, setCurrentToast] = useState<ToastMessage | null>(null);

  const showToast = useCallback((type: ToastType, message: string, duration = 3000) => {
    const id = Date.now().toString();
    setCurrentToast({ id, type, message, duration });

    // 自动消失
    setTimeout(() => {
      setCurrentToast((prev) => (prev?.id === id ? null : prev));
    }, duration);
  }, []);

  const success = useCallback((message: string, duration?: number) => showToast('success', message, duration), [showToast]);
  const error = useCallback((message: string, duration?: number) => showToast('error', message, duration), [showToast]);
  const warning = useCallback((message: string, duration?: number) => showToast('warning', message, duration), [showToast]);
  const info = useCallback((message: string, duration?: number) => showToast('info', message, duration), [showToast]);

  return (
    <ToastContext.Provider value={{ toast: showToast, success, error, warning, info }}>
      {children}
      {currentToast && (
        <div
          className="fixed top-6 left-1/2 -translate-x-1/2 z-50 px-5 py-3 rounded-xl border backdrop-blur-sm shadow-lg animate-in fade-in slide-in-from-top-4 duration-300"
          style={{
            background: TOAST_STYLES[currentToast.type].bg,
            borderColor: TOAST_STYLES[currentToast.type].border,
            color: TOAST_STYLES[currentToast.type].color,
          }}
        >
          <div className="flex items-center gap-2 text-sm font-medium">
            <span className="text-base">{TOAST_STYLES[currentToast.type].icon}</span>
            <span>{currentToast.message}</span>
          </div>
        </div>
      )}
    </ToastContext.Provider>
  );
}

// 自定义 Hook
export function useToast(): ToastContextType {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
}

// 全局 toast 对象（用于 window.toast）
let globalToastRef: ToastContextType | null = null;

export function setGlobalToastRef(ref: ToastContextType) {
  globalToastRef = ref;
}

// 导出全局 toast 对象
export const toast = {
  success: (message: string, duration?: number) => globalToastRef?.success(message, duration),
  error: (message: string, duration?: number) => globalToastRef?.error(message, duration),
  warning: (message: string, duration?: number) => globalToastRef?.warning(message, duration),
  info: (message: string, duration?: number) => globalToastRef?.info(message, duration),
  toast: (type: ToastType, message: string, duration?: number) => globalToastRef?.toast(type, message, duration),
};
