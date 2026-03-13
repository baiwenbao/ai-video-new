import { axiosInstance } from '@/lib/utils/axios';
import type { ApiResponse } from '@/lib/utils/axios';

import { createModel } from '@rematch/core';
import type { Scene } from '@/types/scene';
export interface SceneState {
  items: Scene[];
  selectedSceneId: string | null;
  isEditing: boolean;
}

const initialState: SceneState = {
  items: [],
  selectedSceneId: null,
  isEditing: false,
};

export const scene = createModel()({
  state: initialState,

  reducers: {
    setScenes(state, scenes: Scene[]) {
      return { ...state, items: scenes };
    },

    addScene(state, scene: Scene) {
      const items = [...state.items, scene].sort((a, b) => a.order - b.order);
      return { ...state, items };
    },

    updateScene(state, updatedScene: Scene) {
      return {
        ...state,
        items: state.items.map(s =>
          s.id === updatedScene.id ? updatedScene : s
        ),
      };
    },

    removeScene(state, sceneId: string) {
      return {
        ...state,
        items: state.items.filter(s => s.id !== sceneId),
        selectedSceneId: state.selectedSceneId === sceneId
          ? null
          : state.selectedSceneId,
      };
    },

    reorderScenes(state, sceneIds: string[]) {
      const sceneMap = new Map(state.items.map(s => [s.id, s]));
      return {
        ...state,
        items: sceneIds
          .map((id, index) => ({ ...sceneMap.get(id)!, order: index }))
          .filter(Boolean),
      };
    },

    selectScene(state, sceneId: string | null) {
      return { ...state, selectedSceneId: sceneId };
    },

    setEditing(state, isEditing: boolean) {
      return { ...state, isEditing };
    },

    updateTimeline(state, timeline: { sceneId: string; start: number; end: number }[]) {
      return {
        ...state,
        items: state.items.map(scene => {
          const t = timeline.find(t => t.sceneId === scene.id);
          if (t) {
            return {
              ...scene,
              timeline: { finalStart: t.start, finalEnd: t.end },
            };
          }
          return scene;
        }),
      };
    },
  },

  effects: (dispatch) => ({
    async saveScene(scene: Scene) {
      const response = (await axiosInstance.put<Scene>(`/scenes/${scene.id}`, scene) as unknown) as ApiResponse<Scene>;
      if (response.success && response.data) {
        dispatch.scene.updateScene(response.data);
        return response.data;
}
      return null;
    }
}),
});
