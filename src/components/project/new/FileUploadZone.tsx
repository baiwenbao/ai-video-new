'use client';

import React, { useRef, useState } from 'react';

interface FileUploadZoneProps {
  onFilesSelected: (files: FileList | File[]) => Promise<void>;
  disabled?: boolean;
}

export function FileUploadZone({ onFilesSelected, disabled }: FileUploadZoneProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files.length > 0) {
      await onFilesSelected(e.dataTransfer.files);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      await onFilesSelected(files);
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const dropzoneClass = isDragging
    ? 'bg-[rgba(212,168,83,0.1)] border-2 border-dashed border-[var(--accent-primary)]'
    : 'bg-[var(--bg-card)] border-2 border-dashed border-[var(--border-subtle)]';

  return (
    <div>
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        accept=".txt,.md"
        multiple
        className="hidden"
        disabled={disabled}
      />
      <div
        onClick={() => fileInputRef.current?.click()}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={'p-8 rounded-2xl text-center cursor-pointer transition-all ' + dropzoneClass}
      >
        <div className="flex flex-col items-center gap-3">
          <div className="w-14 h-14 bg-[var(--bg-tertiary)] rounded-xl flex items-center justify-center">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--text-muted)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
              <polyline points="17 8 12 3 7 8"></polyline>
              <line x1="12" y1="3" x2="12" y2="15"></line>
            </svg>
          </div>
          <div>
            <p className="text-[var(--text-primary)] font-medium m-0">
              点击上传或拖拽文件到此处
            </p>
            <p className="text-[var(--text-muted)] text-sm mt-2">
              支持 .txt, .md 格式，可一次上传多个章节
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
