import type { IProject } from '@/lib/db/models/Project';
import { Project } from '@/lib/db/models/Project';

/**
 * 保存项目并更新 updatedAt 时间戳
 * @param project 项目对象
 */
export async function saveProject(project: IProject): Promise<void> {
  project.updatedAt = new Date();
  
  // 检查是否是 Mongoose 文档（有 save 方法）
  if ('save' in project && typeof project.save === 'function') {
    await project.save();
  } else {
    // 纯 JavaScript 对象，使用 findByIdAndUpdate
    await Project.findByIdAndUpdate(project._id, project, { new: true }).exec();
  }
}
