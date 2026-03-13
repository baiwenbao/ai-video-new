import { useState, useEffect } from 'react';
import type { Scene } from '@/types/domain/scene';

interface EditSceneShotsModalProps {
  scene: Scene;
  isOpen: boolean;
  onSave: (updatedScene: Scene) => void;
  onCancel: () => void;
}

export function EditSceneShotsModal({ scene, isOpen, onSave, onCancel }: EditSceneShotsModalProps) {
  const [editedShots, setEditedShots] = useState<any[]>([]);
  const [selectedShotIndex, setSelectedShotIndex] = useState(0);

  useEffect(() => {
    if (scene.shots) {
      setEditedShots([...scene.shots]);
    }
  }, [scene]);

  // ESC键关闭弹窗
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCancel();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    document.body.style.overflow = 'hidden';

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'unset';
    };
  }, [isOpen, onCancel]);

  const handleSave = () => {
    // 创建更新后的场景对象
    const updatedScene = {
      ...scene,
      shots: [...editedShots],
    };

    onSave(updatedScene);
  };

  const handlePromptChange = (index: number, value: string) => {
    const updatedShots = [...editedShots];
    updatedShots[index] = {
      ...updatedShots[index],
      visual: {
        ...updatedShots[index].visual,
        prompt: value,
      },
    };
    setEditedShots(updatedShots);
  };

  const handleVideoPromptChange = (index: number, value: string) => {
    const updatedShots = [...editedShots];
    updatedShots[index] = {
      ...updatedShots[index],
      visual: {
        ...updatedShots[index].visual,
        videoPrompt: value,
      },
    };
    setEditedShots(updatedShots);
  };

  if (!isOpen || !scene.shots || scene.shots.length === 0) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 bg-black/85 flex items-center justify-center z-[9999] p-4 animate-in fade-in duration-200"
      onClick={onCancel}
    >
      <div
        className="relative max-w-4xl w-full max-h-[90vh] bg-[var(--bg-card)] rounded-2xl border border-[var(--border-subtle)] overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          className="absolute top-3 right-3 w-10 h-10 bg-[var(--bg-tertiary)] border border-[var(--border-subtle)] rounded-full text-[var(--text-primary)] text-[1.75rem] leading-none cursor-pointer flex items-center justify-center transition-all duration-200 z-10 hover:bg-[var(--bg-secondary)] hover:border-[var(--border-active)]"
          onClick={onCancel}
        >
          ×
        </button>

        <div className="p-6 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]">
          <h2 className="m-0 text-xl font-bold text-[var(--text-primary)]">
            编辑场景镜头 - {scene.narration?.text?.substring(0, 30) || `场景 ${scene.order}`}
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
              {editedShots.map((shot, index) => (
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
                  {shot.characterName && (
                    <div className="mt-1 text-xs text-[var(--text-secondary)] truncate">
                      角色: {shot.characterName}
                    </div>
                  )}
                  <div className="mt-1 text-xs text-[var(--text-muted)] truncate">
                    {shot.visual.prompt.substring(0, 40)}...
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 右侧编辑区域 */}
          <div className="flex-1 flex flex-col overflow-hidden">
            <div className="p-4 border-b border-[var(--border-subtle)]">
              <div className="flex items-center justify-between">
                <h3 className="m-0 text-[var(--text-primary)] font-medium">
                  编辑镜头 {selectedShotIndex + 1}
                </h3>
                <span className="text-xs px-2 py-1 rounded-full bg-[var(--bg-tertiary)] text-[var(--text-muted)]">
                  {editedShots[selectedShotIndex]?.type}
                </span>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              {editedShots[selectedShotIndex]?.characterName && (
                <div className="mb-4">
                  <h4 className="m-0 text-sm font-medium text-[var(--text-secondary)] mb-1">角色</h4>
                  <p className="m-0 text-[var(--text-primary)]">{editedShots[selectedShotIndex].characterName}</p>
                </div>
              )}

              <div className="mb-4">
                <h4 className="m-0 text-sm font-medium text-[var(--text-secondary)] mb-1">视觉提示词</h4>
                <textarea
                  value={editedShots[selectedShotIndex]?.visual?.prompt || ''}
                  onChange={(e) => handlePromptChange(selectedShotIndex, e.target.value)}
                  className="w-full px-3 py-2 border border-[var(--border-subtle)] rounded-lg bg-[var(--bg-primary)] text-[var(--text-primary)] text-sm box-border min-h-[100px] resize-vertical"
                />
              </div>

              <div className="mb-4">
                <h4 className="m-0 text-sm font-medium text-[var(--text-secondary)] mb-1">视频提示词</h4>
                <textarea
                  value={editedShots[selectedShotIndex]?.visual?.videoPrompt || ''}
                  onChange={(e) => handleVideoPromptChange(selectedShotIndex, e.target.value)}
                  className="w-full px-3 py-2 border border-[var(--border-subtle)] rounded-lg bg-[var(--bg-primary)] text-[var(--text-primary)] text-sm box-border min-h-[100px] resize-vertical"
                />
              </div>

              <div className="grid grid-cols-2 gap-4 mb-4">
                <div>
                  <h4 className="m-0 text-sm font-medium text-[var(--text-secondary)] mb-1">运镜方式</h4>
                  <select
                    value={editedShots[selectedShotIndex]?.motionType || 'static'}
                    onChange={(e) => {
                      const updatedShots = [...editedShots];
                      updatedShots[selectedShotIndex] = {
                        ...updatedShots[selectedShotIndex],
                        motionType: e.target.value,
                      };
                      setEditedShots(updatedShots);
                    }}
                    className="w-full px-3 py-2 border border-[var(--border-subtle)] rounded-lg bg-[var(--bg-primary)] text-[var(--text-primary)] text-sm"
                  >
                    <option value="static">固定镜头</option>
                    <option value="slow_pan">缓慢平移</option>
                    <option value="zoom_in">推进</option>
                    <option value="zoom_out">拉远</option>
                    <option value="pan_left">左移</option>
                    <option value="pan_right">右移</option>
                    <option value="pan_up">上移</option>
                    <option value="pan_down">下移</option>
                    <option value="dynamic">动态镜头</option>
                  </select>
                </div>
                <div>
                  <h4 className="m-0 text-sm font-medium text-[var(--text-secondary)] mb-1">镜头时长 (ms)</h4>
                  <input
                    type="number"
                    min="500"
                    step="100"
                    value={editedShots[selectedShotIndex]?.estimatedDuration || 2000}
                    onChange={(e) => {
                      const updatedShots = [...editedShots];
                      updatedShots[selectedShotIndex] = {
                        ...updatedShots[selectedShotIndex],
                        estimatedDuration: parseInt(e.target.value) || 2000,
                      };
                      setEditedShots(updatedShots);
                    }}
                    className="w-full px-3 py-2 border border-[var(--border-subtle)] rounded-lg bg-[var(--bg-primary)] text-[var(--text-primary)] text-sm"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="px-6 py-4 border-t border-[var(--border-subtle)] bg-[var(--bg-card)] flex justify-end gap-3">
          <button
            className="px-4 py-2 bg-[var(--accent-secondary)] text-white border-none rounded-lg text-base font-medium cursor-pointer hover:opacity-90"
            onClick={onCancel}
          >
            取消
          </button>
          <button
            className="px-4 py-2 bg-[var(--accent-primary)] text-white border-none rounded-lg text-base font-medium cursor-pointer hover:opacity-90"
            onClick={handleSave}
          >
            保存
          </button>
        </div>
      </div>
    </div>
  );
}