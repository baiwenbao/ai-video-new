export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  errors?: Record<string, string>;
}

export interface ProjectUpdateInput {
  name?: string;
  description?: string;
  status?: string;
}

export interface GenerateRequest {
  projectId: string;
  options?: GenerateOptions;
}

export interface GenerateOptions {
  skipAudio?: boolean;
  skipVideo?: boolean;
  skipImages?: boolean;
}

export interface ProgressUpdate {
  projectId: string;
  stage: string;
  progress: number;
  message?: string;
}

export interface ParseStepResult<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}
