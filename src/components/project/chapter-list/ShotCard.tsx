'use client';

import { useState } from 'react';
import type { SceneShot } from '@/types/domain/scene';

interface ShotCardProps {
    shot: SceneShot;
    chapterId: string;
    sceneId: string;
    onProcessShot: (chapterId: string, sceneId: string, shotIndex: number, type: 'image' | 'video', referExistingImage?: boolean) => Promise<void>;
    onPreview: (imageUrl?: string, videoUrl?: string, prompt?: string) => void;
    disabled?: boolean;
}

export function ShotCard({
    shot,
    chapterId,
    sceneId,
    onProcessShot,
    onPreview,
    disabled
}: ShotCardProps) {
    const [loading, setLoading] = useState<'image' | 'video' | 'refine' | null>(null);
    const hasImage = !!(shot.assets?.imageUrl || shot.assets?.imagePath);
    const hasVideo = !!(shot.assets?.videoUrl || shot.assets?.videoPath);

    const handleAction = async (type: 'image' | 'video', referExisting?: boolean) => {
        setLoading(referExisting ? 'refine' : type);
        try {
            await onProcessShot(chapterId, sceneId, shot.shotIndex, type, referExisting);
        } catch (error) {
            console.error(`Failed to generate ${type}:`, error);
        } finally {
            setLoading(null);
        }
    };

    return (
        <div className="bg-[var(--bg-card)] border border-[var(--border-subtle)] rounded-xl overflow-hidden w-[220px] flex flex-col transition-all hover:shadow-lg hover:border-[var(--border-hover)]">
            <div
                className="relative aspect-video bg-[var(--bg-tertiary)] flex items-center justify-center cursor-pointer group"
                onClick={() => onPreview(
                    shot.assets?.imageUrl || shot.assets?.imagePath,
                    shot.assets?.videoUrl || shot.assets?.videoPath,
                    shot.visual.prompt
                )}
            >
                {hasVideo ? (
                    <video
                        src={shot.assets?.videoUrl || shot.assets?.videoPath}
                        className="w-full h-full object-cover"
                    />
                ) : hasImage ? (
                    <img
                        src={shot.assets?.imageUrl || shot.assets?.imagePath}
                        alt={`Shot ${shot.shotIndex + 1}`}
                        className="w-full h-full object-cover"
                    />
                ) : (
                    <div className="flex flex-col items-center gap-1 text-[var(--text-muted)] opacity-50">
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                            <circle cx="8.5" cy="8.5" r="1.5" />
                            <polyline points="21 15 16 10 5 21" />
                        </svg>
                        <span className="text-[10px]">待生成</span>
                    </div>
                )}

                <div className="absolute top-1.5 left-1.5 px-1.5 py-0.5 bg-black/60 rounded text-[10px] text-white backdrop-blur-sm">
                    镜 {shot.shotIndex + 1}
                </div>

                {hasVideo && (
                    <div className="absolute bottom-1.5 right-1.5 w-6 h-6 bg-black/70 rounded-full flex items-center justify-center text-white scale-75 group-hover:scale-100 transition-transform">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M8 5v14l11-7z" />
                        </svg>
                    </div>
                )}
            </div>

            <div className="p-2 flex-1 flex flex-col gap-2">
                <div className="text-[10px] text-[var(--text-muted)] line-clamp-2 leading-tight h-[30px]" title={shot.visual.prompt}>
                    {shot.visual.prompt}
                </div>

                <div className="flex gap-1.5">
                    {!hasImage ? (
                        <button
                            onClick={(e) => { e.stopPropagation(); handleAction('image'); }}
                            disabled={disabled || !!loading}
                            className="flex-1 py-1 text-[10px] font-semibold rounded transition-all cursor-pointer bg-[var(--accent-primary)] text-[#0a0a0b] hover:opacity-90 disabled:opacity-40"
                        >
                            {loading === 'image' ? '生成中...' : '生图'}
                        </button>
                    ) : (
                        <>
                            <button
                                onClick={(e) => { e.stopPropagation(); handleAction('image', true); }}
                                disabled={disabled || !!loading}
                                className="flex-1 py-1 text-[9px] font-semibold rounded transition-all cursor-pointer bg-[var(--bg-tertiary)] text-[var(--text-primary)] border border-[var(--border-subtle)] hover:border-[var(--accent-primary)] disabled:opacity-40"
                                title="以当前图为参考进行优化"
                            >
                                {loading === 'refine' ? '优化中...' : '图生图'}
                            </button>
                            <button
                                onClick={(e) => { e.stopPropagation(); handleAction('image', false); }}
                                disabled={disabled || !!loading}
                                className="flex-1 py-1 text-[9px] font-semibold rounded transition-all cursor-pointer bg-[var(--bg-tertiary)] text-[var(--text-muted)] border border-[var(--border-subtle)] hover:bg-[var(--bg-secondary)] disabled:opacity-40"
                                title="直接重新生成"
                            >
                                {loading === 'image' ? '生成中...' : '重做图'}
                            </button>
                        </>
                    )}

                    <button
                        onClick={(e) => { e.stopPropagation(); handleAction('video'); }}
                        disabled={disabled || !hasImage || !!loading}
                        className={`px-3 py-1 text-[10px] font-semibold rounded transition-all cursor-pointer ${hasVideo
                            ? 'bg-[var(--bg-tertiary)] text-[var(--text-primary)] border border-[var(--border-subtle)] hover:bg-[var(--bg-secondary)]'
                            : hasImage
                                ? 'bg-[#8a2be2] text-white hover:opacity-90'
                                : 'bg-[var(--bg-tertiary)] text-[var(--text-muted)] border border-[var(--border-subtle)]'
                            } disabled:opacity-40 disabled:cursor-not-allowed`}
                    >
                        {loading === 'video' ? '...' : hasVideo ? '重载视' : '生视'}
                    </button>
                </div>
            </div>
        </div>
    );
}
