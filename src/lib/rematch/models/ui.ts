import { createModel } from '@rematch/core';

export interface Notification {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  message: string;
}

export interface UIState {
  sidebarOpen: boolean;
  activePanel: 'scenes' | 'assets' | 'settings';
  notifications: Notification[];
  isGenerating: boolean;
  generationProgress: number;
  generationStep: string;
  regeneratingEnvironmentId: string | null;
}

const initialState: UIState = {
  sidebarOpen: true,
  activePanel: 'scenes',
  notifications: [],
  isGenerating: false,
  generationProgress: 0,
  generationStep: '',
  regeneratingEnvironmentId: null,
};

export const ui = createModel()({
  state: initialState,

  reducers: {
    toggleSidebar(state) {
      return { ...state, sidebarOpen: !state.sidebarOpen };
    },

    setActivePanel(state, panel: UIState['activePanel']) {
      return { ...state, activePanel: panel };
    },

    addNotification(state, notification: Omit<Notification, 'id'>) {
      const id = Math.random().toString(36).substr(2, 9);
      return {
        ...state,
        notifications: [...state.notifications, { ...notification, id }],
      };
    },

    removeNotification(state, notificationId: string) {
      return {
        ...state,
        notifications: state.notifications.filter(n => n.id !== notificationId),
      };
    },

    setGenerating(state, isGenerating: boolean) {
      return { ...state, isGenerating };
    },

    setGenerationProgress(state, progress: number) {
      return { ...state, generationProgress: Math.min(100, Math.max(0, progress)) };
    },

    setGenerationStep(state, step: string) {
      return { ...state, generationStep: step };
    },

    resetGeneration(state) {
      return {
        ...state,
        isGenerating: false,
        generationProgress: 0,
        generationStep: '',
      };
    },

    setRegeneratingEnvironmentId(state, environmentId: string | null) {
      return { ...state, regeneratingEnvironmentId: environmentId };
    },
  },
});
