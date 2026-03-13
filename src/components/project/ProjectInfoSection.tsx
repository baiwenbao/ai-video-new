'use client';

import { Project } from '@/types/domain/project';

interface ProjectInfoSectionProps {
  project: Project;
}

export function ProjectInfoSection({ project }: ProjectInfoSectionProps) {
  const chapterCount = project.chapters?.length || 0;
  const characterCount = project.characterLibrary?.length || 0;

  return (
    <section className="px-6 py-6 bg-[var(--bg-card)] rounded-[14px] border border-[var(--border-subtle)]">
      <h2 className="text-[1.25rem] mb-4 text-[var(--text-primary)] m-0">项目信息</h2>
      <div className="grid grid-cols-2 gap-4 text-sm">
        <div>
          <span className="text-[var(--text-muted)]">章节数量：</span>
          <span className="text-[var(--text-secondary)]">{chapterCount} 章</span>
        </div>
        <div>
          <span className="text-[var(--text-muted)]">角色数量：</span>
          <span className="text-[var(--text-secondary)]">{characterCount} 个</span>
        </div>
        <div>
          <span className="text-[var(--text-muted)]">创建时间：</span>
          <span className="text-[var(--text-secondary)]">
            {new Date(project.createdAt).toLocaleDateString('zh-CN')}
          </span>
        </div>
        <div>
          <span className="text-[var(--text-muted)]">更新时间：</span>
          <span className="text-[var(--text-secondary)]">
            {new Date(project.updatedAt).toLocaleDateString('zh-CN')}
          </span>
        </div>
      </div>

      {project.output?.finalVideoUrls && project.output.finalVideoUrls.length > 0 && (
        <div className="mt-4 pt-4 border-t border-[var(--border-subtle)]">
          <div className="inline-flex flex-col gap-2">
            <span className="text-[var(--text-muted)] text-sm">章节视频：</span>
            {project.output.finalVideoUrls.map((url, index) => (
              <a
                key={url}
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 text-[var(--accent-primary)] no-underline font-medium"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polygon points="5 3 19 12 5 21 5 3"></polygon>
                </svg>
                第 {index + 1} 章视频
              </a>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
