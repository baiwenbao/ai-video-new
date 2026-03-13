import { axiosInstance } from '@/lib/utils/axios';
import { createModel } from '@rematch/core';
import type { Project, ChapterInput } from '@/types';

export interface ProjectState {
  items: Project[];
  currentProject: Project | null;
  error: string | null;
  activeChapterId: string | null;
  parseProgress: string | null;
}

const initialState: ProjectState = {
  items: [],
  currentProject: null,
  error: null,
  activeChapterId: null,
  parseProgress: null,
};

export const project = createModel()({
  state: initialState,

  reducers: {
    setProjects(state, projects: Project[]) { return { ...state, items: projects }; },
    setCurrentProject(state, project: Project | null) { return { ...state, currentProject: project }; },
    addProject(state, project: Project) { return { ...state, items: [...state.items, project] }; },
    updateProject(state, updatedProject: Project) {
      return {
        ...state,
        items: state.items.map(p => p.id === updatedProject.id ? updatedProject : p),
        currentProject: state.currentProject?.id === updatedProject.id ? updatedProject : state.currentProject,
      };
    },
    removeProject(state, projectId: string) {
      return {
        ...state,
        items: state.items.filter(p => p.id !== projectId),
        currentProject: state.currentProject?.id === projectId ? null : state.currentProject,
      };
    },
    setError(state, error: string | null) { return { ...state, error }; },
    clearError(state) { return { ...state, error: null }; },
    setActiveChapterId(state, chapterId: string | null) { return { ...state, activeChapterId: chapterId }; },
    setParseProgress(state, parseProgress: string | null) { return { ...state, parseProgress }; },
  },

  effects: (dispatch) => ({
    async fetchProjects() {
      const response = await axiosInstance.get<unknown>('/projects');
      const projects = (response.data as { success: boolean; data: Project[] }).data || [];
      dispatch.project.setProjects(projects);
    },
    async fetchProject(projectId: string) {
      const response = await axiosInstance.get<unknown>(`/projects/${projectId}`);
      const project = (response.data as { success: boolean; data: Project }).data || null;
      dispatch.project.setCurrentProject(project);
    },

    async createProject(input: { name: string; novelContent?: string; chapters?: ChapterInput[]; styleId?: string }) {
      const chapters = input.chapters || (input.novelContent ? [{ content: input.novelContent, order: 1 }] : []);
      const response = await axiosInstance.post<unknown>('/projects', { name: input.name, chapters, styleId: input.styleId });
      const project = (response.data as { success: boolean; data: Project }).data;
      dispatch.project.addProject(project);
      return project;
    },
    async updateProject({ projectId, updates }: { projectId: string; updates: Partial<Project> }) {
      const response = await axiosInstance.put<unknown>(`/projects/${projectId}`, updates);
      dispatch.project.updateProject((response.data as { success: boolean; data: Project }).data);
    },

    async deleteProject(projectId: string) {
      await axiosInstance.delete<void>(`/projects/${projectId}`);
      dispatch.project.removeProject(projectId);
    },

    async createChapter(chapter: ChapterInput) {
      const response = await axiosInstance.post<unknown>('/chapters', chapter);
      return response.data;
    },

    async updateChapter({ chapterId, updates }: { chapterId: string; updates: Record<string, unknown> }) {
      const response = await axiosInstance.put<unknown>(`/chapters/${chapterId}`, updates);
      return response.data;
    },

    async deleteChapter(chapterId: string) {
      await axiosInstance.delete<void>(`/chapters/${chapterId}`);
      dispatch.project.setActiveChapterId(null);
    },

    async setActiveChapter(chapterId: string | null) {
      dispatch.project.setActiveChapterId(chapterId);
    },

    async regenerateNarration({ chapterId, text }: { chapterId: string; text: string }) {
      const response = await axiosInstance.post<unknown>(`/chapters/${chapterId}/regenerate-narration`, { text });
      return response.data;
    },

    async processChapter({ chapterId }: { chapterId: string }) {
      const response = await axiosInstance.post<unknown>(`/chapters/${chapterId}/process`);
      return response.data;

    },

    async regenerateAudio({ chapterId }: { chapterId: string }) {
      const response = await axiosInstance.post<unknown>(`/chapters/${chapterId}/regenerate-audio`);
      return response.data;
    },

    async regenerateVideo({ chapterId }: { chapterId: string }) {
      const response = await axiosInstance.post<unknown>(`/chapters/${chapterId}/regenerate-video`);
      return response.data;
    },

    async exportProject(projectId: string) {
      const response = await axiosInstance.post<unknown>(`/projects/${projectId}/export`);
      return response.data;
    },

    async resetChapter({ chapterId, projectId }: { chapterId: string; projectId: string }) {
      const response = await axiosInstance.post<unknown>(`/chapters/${chapterId}/reset`, { projectId });
      return response.data;
    },

    async parseChapter({ chapterId, projectId }: { chapterId: string; projectId: string }) {
      dispatch.project.setParseProgress('正在建立连接...');
      return new Promise(async (resolve, reject) => {
        try {
          const response = await fetch(`/api/chapters/${chapterId}/parse`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ projectId }),
          });

          if (!response.ok) {
            let errMsg = '响应失败';
            try { const errData = await response.json(); errMsg = errData.error || errMsg; } catch (e) { }
            dispatch.project.setParseProgress(null);
            return reject(new Error(errMsg));
          }

          const reader = response.body?.getReader();
          if (!reader) throw new Error('流对象不可用');

          const decoder = new TextDecoder();
          let done = false;
          let buffer = '';

          while (!done) {
            const { value, done: doneReading } = await reader.read();
            done = doneReading;
            if (value) {
              buffer += decoder.decode(value, { stream: true });
              const lines = buffer.split('\n\n');
              buffer = lines.pop() || ''; // 最后一部分可能不完整

              for (const block of lines) {
                const eventMatch = block.match(/event: (.*)\n/);
                const dataMatch = block.match(/data: (.*)/);
                if (eventMatch && dataMatch) {
                  const eventType = eventMatch[1].trim();
                  try {
                    const data = JSON.parse(dataMatch[1].trim());
                    if (eventType === 'progress') {
                      dispatch.project.setParseProgress(data.message);
                    } else if (eventType === 'complete') {
                      dispatch.project.setParseProgress(null);
                      return resolve(data);
                    } else if (eventType === 'error') {
                      dispatch.project.setParseProgress(null);
                      return reject(new Error(data.error || '解析过程错误'));
                    }
                  } catch (e) {
                    // JSON parsing warning ignored for partial chunks, 
                    // though stream protocol expects complete stringified JSON in 'data:'
                  }
                }
              }
            }
          }
          dispatch.project.setParseProgress(null);
        } catch (error) {
          dispatch.project.setParseProgress(null);
          reject(error);
        }
      });
    },

    async generateCharacters({ chapterId, projectId }: { chapterId: string; projectId: string }) {
      const response = await axiosInstance.post<unknown>(`/chapters/${chapterId}/characters`, { projectId });
      return response.data;
    },

    async generateAudio({ chapterId, projectId }: { chapterId: string; projectId: string }) {
      const response = await axiosInstance.post<unknown>(`/chapters/${chapterId}/generate-audio`, { projectId });
      return response.data;
    },

    async processScenes({ chapterId, projectId, options }: {
      chapterId: string;
      projectId: string;
      options?: { generateImages?: boolean; generateVideos?: boolean };
    }) {
      const response = await axiosInstance.post<unknown>(`/chapters/${chapterId}/scenes`, {
        projectId,
        ...options
      });
      return response.data;
    },

    async renderFinalVideo({ chapterId, projectId }: { chapterId: string; projectId: string }) {
      const response = await axiosInstance.post<unknown>(`/api/render/${chapterId}?projectId=${projectId}`);
      return response.data;
    },

    async regenerateEnvironment({ projectId, envId }: { projectId: string; envId: string }) {
      const response = await axiosInstance.post<unknown>(
        `/projects/${projectId}/scene-environments/${envId}/regenerate`
      );
      if ((response.data as { success: boolean }).success) {
        // 重新获取项目数据以更新环境列表
        await dispatch.project.fetchProject(projectId);
      }
      return response.data;
    },
  }),

});
