import type { APIRequestContext } from '@playwright/test';
import type { Project } from '@/types';

export interface TestProjectInput {
  name: string;
  description?: string;
  chapters?: {
    title?: string;
    content: string;
    order?: number;
  }[];
}

export interface TestProjectResult {
  success: boolean;
  data?: {
    id: string;
    name: string;
    status: string;
    chapterCount: number;
  };
  error?: string;
}

export interface TestChapterProcessResult {
  success: boolean;
  data?: {
    chapterId: string;
    status: string;
  };
  error?: string;
}

export class ApiClient {
  constructor(private request: APIRequestContext) {}

  async createProject(input: TestProjectInput): Promise<TestProjectResult> {
    const response = await this.request.post('/api/projects', {
      data: input,
    });
    return response.json();
  }

  async getProject(projectId: string): Promise<{ success: boolean; data?: Project; error?: string }> {
    const response = await this.request.get(`/api/projects/${projectId}`);
    return response.json();
  }

  async deleteProject(projectId: string): Promise<{ success: boolean; error?: string }> {
    const response = await this.request.delete(`/api/projects/${projectId}`);
    return response.json();
  }

  async processChapter(projectId: string, chapterId: string): Promise<TestChapterProcessResult> {
    const response = await this.request.post(`/api/chapters/${chapterId}/process`, {
      data: { projectId },
    });
    return response.json();
  }

  async getChapterStatus(projectId: string, chapterId: string): Promise<{
    success: boolean;
    data?: { status: string; progress?: number; error?: string };
    error?: string;
  }> {
    const response = await this.request.get(`/api/chapters/${chapterId}/status`, {
      params: { projectId },
    });
    return response.json();
  }

  async getStyles(): Promise<{
    success: boolean;
    data?: Array<{ id: string; name: string }>;
    error?: string;
  }> {
    const response = await this.request.get('/api/styles');
    return response.json();
  }

  async setDefaultStyle(styleId: string): Promise<{
    success: boolean;
    error?: string;
  }> {
    const response = await this.request.post(`/api/styles/${styleId}/set-default`);
    return response.json();
  }

  async regenerateScene(sceneId: string): Promise<{
    success: boolean;
    data?: { sceneId: string; status: string };
    error?: string;
  }> {
    const response = await this.request.post(`/api/scenes/${sceneId}/regenerate`);
    return response.json();
  }
}
