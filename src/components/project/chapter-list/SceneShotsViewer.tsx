import { useState, useEffect } from 'react';
import type { Scene } from '@/types/domain/scene';

interface SceneShotsViewerProps {
  scene: Scene;
  isOpen: boolean;
  onClose: () => void;
}

export function SceneShotsViewer({ scene, isOpen, onClose }: SceneShotsViewerProps) {
  const [selectedShotIndex, setSelectedShotIndex] = useState(0);

  // ESC键关闭弹窗
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    document.body.style.overflow = 'hidden';

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'unset';
    };
  }, [isOpen, onClose]);

  if (!isOpen || !scene.shots || scene.shots.length === 0) {
    return null;
  }

  const selectedShot = scene.shots[selectedShotIndex];

  return (
    <div
      className="fixed inset-0 bg-black/85 flex items-center justify-center z-[9999] p-4 animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="relative max-w-4xl w-full max-h-[90vh] bg-[var(--bg-card)] rounded-2xl border border-[var(--border-subtle)] overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          className="absolute top-3 right-3 w-10 h-10 bg-[var(--bg-tertiary)] border border-[var(--border-subtle)] rounded-full text-[var(--text-primary)] text-[1.75rem] leading-none cursor-pointer flex items-center justify-center transition-all duration-200 z-10 hover:bg-[var(--bg-secondary)] hover:border-[var(--border-active)]"
          onClick={onClose}
        >
          ×
        </button>

        <div className="p-6 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]">
          <h2 className="m-0 text-xl font-bold text-[var(--text-primary)]">
            场景镜头详情 - {scene.narration?.text?.substring(0, 30) || `场景 ${scene.order}`}
          </h2>
          <p className="m-0 mt-1 text-[var(--text-secondary)]">
            共 {scene.shots.length} 个镜头
          </p>
        </div>

        <div className="flex flex-1 overflow-hidden">
          {/* 左侧镜头列表 */}
          <div className="w-64 border-r border-[var(--border-subtle)] flex flex-col">
            <div className="p-4 border-b border-[var(--border-subtle)]">
              <h3 className="m-0 text-[var(--text-primary)] font-medium">镜头列表</h3>
            </div>
            <div className="flex-1 overflow-y-auto">
              {scene.shots.map((shot, index) => (
                <div
                  key={shot.shotIndex}
                  className={`p-4 border-b border-[var(--border-subtle)] cursor-pointer transition-colors ${selectedShotIndex === index
                    ? 'bg-[var(--accent-primary)/20] border-l-4 border-l-[var(--accent-primary)]'
                    : 'hover:bg-[var(--bg-secondary)]'
                    }`}
                  onClick={() => setSelectedShotIndex(index)}
                >
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-[var(--text-primary)]">
                      镜头 {shot.shotIndex + 1}
                    </span>
                    <span className="text-xs px-2 py-1 rounded-full bg-[var(--bg-tertiary)] text-[var(--text-muted)]">
                      {shot.type}
                    </span>
                  </div>
                  {shot.characterNames && shot.characterNames[0] && (
                    <div className="mt-1 text-xs text-[var(--text-secondary)] truncate">
                      角色: {shot.characterNames[0]}
                    </div>
                  )}
                  <div className="mt-1 text-xs text-[var(--text-muted)] truncate">
                    {shot.visual.prompt.substring(0, 40)}...
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 右侧镜头详情 */}
          <div className="flex-1 flex flex-col overflow-hidden">
            <div className="p-4 border-b border-[var(--border-subtle)]">
              <div className="flex items-center justify-between">
                <h3 className="m-0 text-[var(--text-primary)] font-medium">
                  镜头 {selectedShot.shotIndex + 1} 详情
                </h3>
                <span className="text-xs px-2 py-1 rounded-full bg-[var(--bg-tertiary)] text-[var(--text-muted)]">
                  {selectedShot.type}
                </span>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              {/* 视觉预览区 */}
              <div className="mb-6 bg-[var(--bg-secondary)] rounded-xl overflow-hidden aspect-video flex items-center justify-center border border-[var(--border-subtle)]">
                {selectedShot.assets?.videoUrl || selectedShot.assets?.videoPath ? (
                  <video
                    src={selectedShot.assets.videoUrl || selectedShot.assets.videoPath}
                    controls
                    className="w-full h-full object-contain"
                  />
                ) : selectedShot.assets?.imageUrl || selectedShot.assets?.imagePath ? (
                  <img
                    src={selectedShot.assets.imageUrl || selectedShot.assets.imagePath}
                    alt={`Shot ${selectedShot.shotIndex + 1}`}
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <div className="flex flex-col items-center gap-2 text-[var(--text-muted)]">
                    <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
                      <circle cx="8.5" cy="8.5" r="1.5"></circle>
                      <polyline points="21 15 16 10 5 21"></polyline>
                    </svg>
                    <span className="text-sm">暂无生成内容</span>
                  </div>
                )}
              </div>

              {selectedShot.characterNames && selectedShot.characterNames[0] && (
                <div className="mb-4">
                  <h4 className="m-0 text-sm font-medium text-[var(--text-secondary)] mb-1">角色</h4>
                  <p className="m-0 text-[var(--text-primary)]">{selectedShot.characterNames[0]}</p>
                </div>
              )}

              {selectedShot.characterState && (
                <div className="mb-4">
                  <h4 className="m-0 text-sm font-medium text-[var(--text-secondary)] mb-1">角色状态</h4>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <span className="text-xs text-[var(--text-muted)]">姿势</span>
                      <p className="m-0 text-[var(--text-primary)]">{selectedShot.characterState.pose}</p>
                    </div>
                    <div>
                      <span className="text-xs text-[var(--text-muted)]">表情</span>
                      <p className="m-0 text-[var(--text-primary)]">{selectedShot.characterState.expression}</p>
                    </div>
                    <div>
                      <span className="text-xs text-[var(--text-muted)]">视线</span>
                      <p className="m-0 text-[var(--text-primary)]">{selectedShot.characterState.gaze}</p>
                    </div>
                  </div>
                </div>
              )}

              <div className="mb-4">
                <h4 className="m-0 text-sm font-medium text-[var(--text-secondary)] mb-1">视觉提示词</h4>
                <p className="m-0 text-[var(--text-primary)] text-sm">{selectedShot.visual.prompt}</p>
              </div>

              {selectedShot.visual.videoPrompt && (
                <div className="mb-4">
                  <h4 className="m-0 text-sm font-medium text-[var(--text-secondary)] mb-1">视频提示词</h4>
                  <p className="m-0 text-[var(--text-primary)] text-sm">{selectedShot.visual.videoPrompt}</p>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4 mb-4">
                <div>
                  <h4 className="m-0 text-sm font-medium text-[var(--text-secondary)] mb-1">运镜方式</h4>
                  <p className="m-0 text-[var(--text-primary)]">{selectedShot.motionType}</p>
                </div>
                <div>
                  <h4 className="m-0 text-sm font-medium text-[var(--text-secondary)] mb-1">镜头时长</h4>
                  <p className="m-0 text-[var(--text-primary)]">
                    {((selectedShot.actualDuration || selectedShot.estimatedDuration || 2000) / 1000).toFixed(1)} 秒
                  </p>
                </div>
              </div>

              {selectedShot.lipSyncText && (
                <div className="mb-4">
                  <h4 className="m-0 text-sm font-medium text-[var(--text-secondary)] mb-1">口型同步文本</h4>
                  <p className="m-0 text-[var(--text-primary)]">{selectedShot.lipSyncText}</p>
                </div>
              )}

              {selectedShot.soundEffect && (
                <div className="mb-4">
                  <h4 className="m-0 text-sm font-medium text-[var(--text-secondary)] mb-1">音效</h4>
                  <p className="m-0 text-[var(--text-primary)]">{selectedShot.soundEffect}</p>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="px-6 py-4 border-t border-[var(--border-subtle)] bg-[var(--bg-card)] text-right">
          <p className="m-0 text-[var(--text-muted)] text-sm">
            点击背景或按 ESC 关闭
          </p>
        </div>
      </div>
    </div>
  );
}