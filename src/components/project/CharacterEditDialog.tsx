'use client';

import React, { useState } from 'react';

export interface CharacterFormData {
  name: string;
  description?: string;
  type: 'protagonist' | 'major' | 'minor' | 'narrator';
  traits?: string;
}

export interface CharacterEditDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: CharacterFormData) => Promise<void>;
  initialData?: CharacterFormData;
  isSubmitting?: boolean;
}

export const CharacterEditDialog = ({
  isOpen,
  onClose,
  onSubmit,
  initialData,
  isSubmitting = false
}: CharacterEditDialogProps) => {
  const [formData, setFormData] = useState<CharacterFormData>({
    name: initialData?.name || '',
    description: initialData?.description || '',
    type: initialData?.type || 'minor',
    traits: initialData?.traits || ''
  });

  if (!isOpen) {
    return null;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.name.trim()) {
      return;
    }

    try {
      await onSubmit(formData);
      setFormData({
        name: '',
        description: '',
        type: 'minor',
        traits: ''
      });
      onClose();
    } catch (_error) {
      console.error('提交角色数据失败:', _error);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[1000]">
      <div className="bg-white rounded-xl p-6 min-w-[480px] max-w-[90%] max-h-[90vh] overflow-y-auto shadow-[0_10px_25px_rgba(0,0,0,0.15)]">
        <h2 className="text-xl font-semibold m-0 mb-5">
          {initialData?.name ? '编辑角色' : '添加角色'}
        </h2>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium" htmlFor="characterName">
              角色名称 *
            </label>
            <input
              id="characterName"
              className="px-3 py-2.5 border border-[#e0e0e0] rounded-lg text-sm outline-none transition-colors focus:border-[#1890ff] disabled:bg-[#f5f5f5] disabled:cursor-not-allowed"
              type="text"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              disabled={isSubmitting}
              placeholder="请输入角色名称"
              required
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium" htmlFor="characterDescription">
              角色描述
            </label>
            <textarea
              id="characterDescription"
              className="px-3 py-2.5 border border-[#e0e0e0] rounded-lg text-sm outline-none transition-colors focus:border-[#1890ff] disabled:bg-[#f5f5f5] disabled:cursor-not-allowed resize-vertical min-h-[80px]"
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              disabled={isSubmitting}
              placeholder="请输入角色描述..."
              rows={3}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium" htmlFor="characterType">
              角色类型
            </label>
            <select
              id="characterType"
              className="px-3 py-2.5 border border-[#e0e0e0] rounded-lg text-sm outline-none transition-colors focus:border-[#1890ff] disabled:bg-[#f5f5f5] disabled:cursor-not-allowed cursor-pointer bg-white"
              value={formData.type}
              onChange={(e) => setFormData({ ...formData, type: e.target.value as CharacterFormData['type'] })}
              disabled={isSubmitting}
            >
              <option value="protagonist">主角</option>
              <option value="major">重要角色</option>
              <option value="minor">次要角色</option>
              <option value="narrator">旁白</option>
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium" htmlFor="characterTraits">
              外貌特征
            </label>
            <textarea
              id="characterTraits"
              className="px-3 py-2.5 border border-[#e0e0e0] rounded-lg text-sm outline-none transition-colors focus:border-[#1890ff] disabled:bg-[#f5f5f5] disabled:cursor-not-allowed resize-vertical min-h-[80px]"
              value={formData.traits}
              onChange={(e) => setFormData({ ...formData, traits: e.target.value })}
              disabled={isSubmitting}
              placeholder="请输入外貌特征..."
              rows={2}
            />
          </div>

          <div className="flex gap-2.5 justify-end mt-2">
            <button
              type="button"
              className="px-5 py-2.5 rounded-lg text-sm font-medium cursor-pointer transition-all border border-[#d9d9d9] bg-white text-[rgba(0,0,0,0.85)] hover:text-[#1890ff] hover:border-[#1890ff] disabled:text-[rgba(0,0,0,0.25)] disabled:border-[#d9d9d9] disabled:cursor-not-allowed"
              onClick={onClose}
              disabled={isSubmitting}
            >
              取消
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-lg text-sm font-medium cursor-pointer transition-all border-none bg-[#1890ff] text-white hover:bg-[#40a9ff] disabled:bg-[#d9d9d9] disabled:cursor-not-allowed"
              disabled={isSubmitting || !formData.name.trim()}
            >
              {isSubmitting ? '提交中...' : initialData?.name ? '保存' : '添加'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
