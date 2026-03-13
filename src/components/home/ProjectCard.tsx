'use client';

import Link from 'next/link';
import type { Project } from '@/types/project';

interface ProjectCardProps {
  project: Project;
}

export function ProjectCard({ project }: ProjectCardProps) {
  const statusMap: Record<string, { bg: string; color: string; text: string }> = {
    processing: { bg: 'rgba(59, 130, 246, 0.15)', color: '#3b82f6', text: '处理中' },
    completed: { bg: 'rgba(52, 199, 89, 0.15)', color: '#34c759', text: '已完成' },
    error: { bg: 'rgba(255, 69, 58, 0.15)', color: '#ff453a', text: '失败' },
    draft: { bg: 'rgba(255, 204, 0, 0.15)', color: '#ffcc00', text: '草稿' },
  };

  const { bg, color, text } = statusMap[project.status] || statusMap.draft;

  const formatDate = (date: Date | string) => {
    return new Date(date).toLocaleDateString('zh-CN', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  return (
    <Link
      href={`/project/${project.id}`}
      className="block bg-[var(--bg-card)] border border-[var(--border-subtle)] rounded-[14px] p-6 transition-all hover:shadow-lg"
    >
      <div className="flex justify-between items-start mb-4">
        <h3 className="text-lg font-semibold m-0 text-[var(--text-primary)]">
          {project.name}
        </h3>
        <span
          style={{
            padding: '0.25rem 0.75rem',
            background: bg,
            color: color,
            borderRadius: '9999px',
            fontSize: '0.75rem',
            fontWeight: '500',
          }}
        >
          {text}
        </span>
      </div>

      {project.description && (
        <p className="text-[var(--text-muted)] text-sm mb-4 whitespace-nowrap overflow-hidden text-ellipsis">
          {project.description}
        </p>
      )}

      <div className="flex gap-6 text-sm text-[var(--text-muted)]">
        <span>{project.chapters?.[0]?.scenes?.length || 0} 个分镜</span>
        <span>{formatDate(project.updatedAt)}</span>
      </div>
    </Link>
  );
}
