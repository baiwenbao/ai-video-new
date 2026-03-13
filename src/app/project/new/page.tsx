'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useDispatch, useSelector } from 'react-redux';
import { ProjectNameInput } from '@/components/project/new/ProjectNameInput';
import { StyleSelector } from '@/components/project/new/StyleSelector';
import { FileUploadZone } from '@/components/project/new/FileUploadZone';
import { ChapterFileList } from '@/components/project/new/ChapterFileList';
import { SubmitButton } from '@/components/project/new/SubmitButton';
import type { RootState, Dispatch } from '@/lib/rematch';
import type { ChapterInput } from '@/types';

interface Style {
  id: string;
  name: string;
  description?: string;
}

interface ChapterFile {
  file: File;
  title: string;
  content: string;
  order: number;
}

const extractTitle = (filename: string): string => {
  const match = filename.match(/第?(\d+)[章节回]?[：:_\s-]*(.+)?/i);
  if (match) {
    const chapterNum = match[1];
    const subtitle = match[2]?.replace(/\.(txt|md)$/i, '').trim();
    return subtitle ? `第${chapterNum}章：${subtitle}` : `第${chapterNum}章`;
  }
  return filename.replace(/\.(txt|md)$/i, '');
};

export default function NewProjectPage() {
  const router = useRouter();
  const dispatch = useDispatch<Dispatch>();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const isSubmitting = useSelector((state: any) => (state as any).loading.models?.project?.createProject ?? false);
  const storeError = useSelector((state: RootState) => state.project.error);

  const [name, setName] = useState('');
  const [chapterFiles, setChapterFiles] = useState<ChapterFile[]>([]);
  const [localError, setLocalError] = useState('');
  const [styles, setStyles] = useState<Style[]>([]);
  const [selectedStyleId, setSelectedStyleId] = useState<string>('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchStyles = async () => {
      try {
        setLoading(true);
        const res = await fetch('/api/styles');
        const data = await res.json();
        if (data.success && data.data) {
          setStyles(data.data);
          // 默认选择第一个风格（韩漫厚涂风）
          if (data.data.length > 0) {
            setSelectedStyleId(data.data[0].id);
          }
        }
      } catch (err) {
        console.error('Failed to fetch styles:', err);
        setLocalError('加载风格列表失败，请刷新页面重试');
      } finally {
        setLoading(false);
      }
    };
    fetchStyles();
  }, []);

  const error = localError || storeError;

  const processFiles = async (files: FileList | File[]) => {
    const validFiles = Array.from(files).filter(
      f => f.name.endsWith('.txt') || f.name.endsWith('.md')
    );

    if (validFiles.length === 0) {
      setLocalError('请上传 .txt 或 .md 格式的文件');
      return;
    }

    setLocalError('');
    dispatch.project.clearError();

    const newChapters: ChapterFile[] = await Promise.all(
      validFiles.map(async (file, index) => {
        const content = await file.text();
        return {
          file,
          title: extractTitle(file.name),
          content,
          order: chapterFiles.length + index + 1,
        };
      })
    );

    setChapterFiles(prev => [...prev, ...newChapters]);
  };

  const moveChapter = (index: number, direction: 'up' | 'down') => {
    const newFiles = [...chapterFiles];
    const targetIndex = direction === 'up' ? index - 1 : index + 1;

    if (targetIndex < 0 || targetIndex >= newFiles.length) return;

    [newFiles[index], newFiles[targetIndex]] = [newFiles[targetIndex], newFiles[index]];

    newFiles.forEach((ch, i) => {
      ch.order = i + 1;
    });

    setChapterFiles(newFiles);
  };

  const removeChapter = (index: number) => {
    const newFiles = chapterFiles.filter((_, i) => i !== index);
    newFiles.forEach((ch, i) => {
      ch.order = i + 1;
    });
    setChapterFiles(newFiles);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setLocalError('请填写项目名称');
      return;
    }
    if (chapterFiles.length === 0) {
      setLocalError('请上传至少一个章节文件');
      return;
    }
    if (!selectedStyleId) {
      setLocalError('请选择画面风格');
      return;
    }

    setLocalError('');
    dispatch.project.clearError();

    const chapters: ChapterInput[] = chapterFiles.map(ch => ({
      title: ch.title,
      novelContent: ch.content,
      order: ch.order,
    }));

    const newProject = await dispatch.project.createProject({
      name,
      chapters,
      styleId: selectedStyleId || undefined
    }) as { id: string } | undefined;
    if (newProject) {
      router.push(`/project/${newProject.id}`);
    }
  };

  return (
    <main className="min-h-screen-[var(--gradient-hero)] p-[3rem_1.5rem]">
      <div className="max-w-3xl mx-auto">
        <div className="animate-fade-in flex items-center gap-6 mb-12">
          <Link
            href="/"
            className="flex items-center justify-center w-11 h-11 bg-[var(--bg-tertiary)] rounded-[10px] text-[var(--text-secondary)] transition-all border border-[var(--border-subtle)] hover:border-[var(--accent-primary)]"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="19" y1="12" x2="5" y2="12"></line>
              <polyline points="12 19 5 12 12 5"></polyline>
            </svg>
          </Link>
          <div>
            <h1 className="text-2xl m-0 text-[var(--text-primary)]">
              创建新项目
            </h1>
            <p className="text-[var(--text-muted)] mt-1 text-sm">
              支持多章节批量上传，角色风格自动统一
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="animate-fade-in-delay-1 flex flex-col gap-8">
          <ProjectNameInput
            value={name}
            onChange={setName}
            disabled={isSubmitting}
          />

          <StyleSelector
            styles={styles}
            selectedStyleId={selectedStyleId}
            onChange={setSelectedStyleId}
            disabled={isSubmitting}
            error={localError && !selectedStyleId ? '请选择画面风格' : undefined}
            loading={loading}
          />

          <div>
            <label className="block text-sm font-medium mb-3 text-[var(--text-secondary)]">
              章节文件
              {chapterFiles.length > 0 && (
                <span className="text-[var(--text-muted)] font-normal ml-2">
                  ({chapterFiles.length} 章)
                </span>
              )}
            </label>
            <FileUploadZone
              onFilesSelected={processFiles}
              disabled={isSubmitting}
            />
          </div>

          <ChapterFileList
            chapters={chapterFiles}
            onMove={moveChapter}
            onRemove={removeChapter}
            disabled={isSubmitting}
          />

          {error && (
            <div className="text-[var(--error)] text-sm p-4 bg-[var(--error-bg)] rounded-xl border border-[var(--error-border)]">
              {error}
            </div>
          )}

          <SubmitButton
            disabled={chapterFiles.length === 0}
            loading={isSubmitting}
          />
        </form>
      </div>
    </main>
  );
}
