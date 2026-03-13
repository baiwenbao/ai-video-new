// 场景环境相关领域类型

export interface SceneEnvironment {
  id: string;
  name: string;
  description?: string; // 环境描述，用于生成图片提示词
  referenceImageUrl: string; // 用户上传的参考图 URL
  referenceImageData?: string; // 用户上传的参考图 base64
  createdPrompt?: string; // 生成的图片提示词
  isPrimary?: boolean; // 是否主环境
  
  // 系统自动生成的参考图字段
  generatedImageUrl?: string; // 系统生成的环境参考图 URL
  isSystemGenerated?: boolean; // 标记参考图是否由系统生成
}
export type SceneEnvironmentCreateInput = Omit<SceneEnvironment, 'id'>;

