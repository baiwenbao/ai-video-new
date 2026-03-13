import { useState, useEffect } from 'react';
import type { SceneEnvironment } from '@/types/domain/sceneEnvironment';

interface SceneEnvironmentSectionProps {
  environments: SceneEnvironment[];
  onAddEnvironment: (name: string, description: string, referenceImageUrl: string) => Promise<void>;
  onRegenerateEnvironment?: (envId: string) => Promise<void>;
  regeneratingId?: string | null;
}

export function SceneEnvironmentSection({
  environments,
  onAddEnvironment,
  onRegenerateEnvironment,
  regeneratingId = null,
}: SceneEnvironmentSectionProps) {
  const [previewEnv, setPreviewEnv] = useState<{ name: string; referenceImageUrl?: string; description?: string } | null>(null);

  // ESC 键关闭预览
  useEffect(() => {
    if (!previewEnv) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPreviewEnv(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    document.body.style.overflow = 'hidden';

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'unset';
    };
  }, [previewEnv]);

  const handleAdd = async () => {
    if (!name.trim()) {
      alert('请填写场景名称');
      return;
    }

    try {
      await onAddEnvironment(name, description, referenceImageUrl);
      setShowAddDialog(false);
      setName('');
      setDescription('');
      setReferenceImageUrl('');
    } catch (err) {
      console.error('添加环境失败:', err);
    }
  };

  const handleRegenerate = async (envId: string) => {
    if (!onRegenerateEnvironment) return;
    await onRegenerateEnvironment(envId);
  };

  const [showAddDialog, setShowAddDialog] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [referenceImageUrl, setReferenceImageUrl] = useState('');

  return (
    <section className="bg-[var(--bg-card)] rounded-[14px] border border-[var(--border-subtle)] p-6">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl m-0 text-[var(--text-primary)]">场景环境库</h2>
        <button
          className="px-4 py-2 bg-[var(--accent-primary)] text-white border-none rounded-lg text-base font-medium cursor-pointer whitespace-nowrap hover:opacity-90"
          onClick={() => setShowAddDialog(true)}
        >
          添加场景环境
        </button>
      </div>
      {showAddDialog && (
        <div className="bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-xl p-6 mb-4">
          <h3 className="m-0 mb-4 text-[var(--text-primary)]">添加新场景环境</h3>
          <input
            type="text"
            className="w-full px-3 py-3 mb-4 border border-[var(--border-subtle)] rounded-lg bg-[var(--bg-primary)] text-[var(--text-primary)] text-base box-border"
            placeholder="场景名称 (如：祠堂)"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <textarea
            className="w-full px-3 py-3 mb-4 border border-[var(--border-subtle)] rounded-lg bg-[var(--bg-primary)] text-[var(--text-primary)] text-base box-border min-h-[80px] resize-vertical"
            placeholder="场景描述 (可选)"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          <input
            type="text"
            className="w-full px-3 py-3 mb-4 border border-[var(--border-subtle)] rounded-lg bg-[var(--bg-primary)] text-[var(--text-primary)] text-base box-border"
            placeholder="参考图 URL (可选)"
            value={referenceImageUrl}
            onChange={(e) => setReferenceImageUrl(e.target.value)}
          />
          <div className="flex gap-3 justify-end">
            <button
              className="px-4 py-2 bg-[var(--accent-secondary)] text-white border-none rounded-lg text-base font-medium cursor-pointer hover:opacity-90"
              onClick={() => setShowAddDialog(false)}
            >
              取消
            </button>
            <button
              className="px-4 py-2 bg-[var(--accent-primary)] text-white border-none rounded-lg text-base font-medium cursor-pointer hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed"
              onClick={handleAdd}
            >
              添加
            </button>
          </div>
        </div>
      )}

      {environments.length === 0 && !showAddDialog ? (
        <p className="text-[var(--text-secondary)] text-center py-8">暂无场景环境</p>
      ) : (
        <div className="flex flex-col gap-4">
          {environments.map((env) => (
            <div key={env.id} className="flex gap-4 p-4 bg-[var(--bg-elevated)] rounded-xl items-center">
              {env.referenceImageUrl && (
                <img
                  src={env.referenceImageUrl}
                  alt={env.name}
                  className="w-[120px] h-[80px] rounded-lg object-cover cursor-pointer"
                  onClick={() => setPreviewEnv({ name: env.name, referenceImageUrl: env.referenceImageUrl, description: env.description })}
                  style={{ cursor: 'pointer' }}
                />
              )}
              <div className="flex-1">
                <h3 className="text-lg font-semibold m-0 mb-1 text-[var(--text-primary)]">{env.name}</h3>
                {env.description && (
                  <p className="text-sm m-0 text-[var(--text-secondary)]">{env.description}</p>
                )}
              </div>
              <div className="flex gap-2">
                {onRegenerateEnvironment && (
                  <button
                    className="px-4 py-2 bg-[var(--accent-secondary)] text-white border-none rounded-lg text-base font-medium cursor-pointer hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed"
                    onClick={() => handleRegenerate(env.id)}
                    disabled={regeneratingId === env.id}
                  >
                    {regeneratingId === env.id ? '生成中...' : '重新生成'}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {previewEnv && (
        <div className="fixed inset-0 bg-black/85 flex items-center justify-center z-[9999] p-4 animate-in fade-in duration-200" onClick={() => setPreviewEnv(null)}>
          <div className="relative max-w-[90vw] max-h-[90vh] bg-[var(--bg-card)] rounded-2xl border border-[var(--border-subtle)] overflow-hidden flex flex-col" onClick={(e) => e.stopPropagation()}>
            <button className="absolute top-3 right-3 w-10 h-10 bg-[var(--bg-tertiary)] border border-[var(--border-subtle)] rounded-full text-[var(--text-primary)] text-[1.75rem] leading-none cursor-pointer flex items-center justify-center transition-all duration-200 z-10 hover:bg-[var(--bg-secondary)] hover:border-[var(--border-active)]" onClick={() => setPreviewEnv(null)}>×</button>

            <div className="flex items-center justify-center bg-[var(--bg-secondary)] h-[60vh] overflow-hidden">
              {previewEnv.referenceImageUrl ? (
                <img
                  src={previewEnv.referenceImageUrl}
                  alt={previewEnv.name}
                  className="max-w-full max-h-full object-contain"
                />
              ) : (
                <div className="text-[var(--text-muted)] text-base">暂无图片</div>
              )}
            </div>

            <div className="px-6 py-5 border-t border-[var(--border-subtle)] bg-[var(--bg-card)]">
              <h2 className="m-0 mb-3 text-[var(--text-primary)] text-[1.5rem]">{previewEnv.name}</h2>
              {previewEnv.description && (
                <div className="mb-3">
                  <h3 className="m-0 mb-2 text-[var(--text-secondary)] text-[0.85rem] font-medium uppercase tracking-wider">场景描述</h3>
                  <p className="m-0 text-[var(--text-muted)] text-[0.9rem] leading-relaxed">{previewEnv.description}</p>
                </div>
              )}
              <p className="mt-3 text-[var(--text-muted)] text-[0.85rem]">点击背景或按 ESC 关闭</p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
