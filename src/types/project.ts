// 重导出 domain 中的所有类型
// 注意: MotionType 从 ./scene 导出，不在 project 中
export type {
  Project,
  ProjectStatus,
  ProjectSettings,
  ProjectOutput,
  OutputStrategy,
  ProjectCreateInput,
  ProjectCreateResult,
  ProjectUpdateInput,
  ProjectListItem,
  ProjectDetail,
} from './domain/project';
