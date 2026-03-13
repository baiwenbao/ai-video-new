'use client';

import type { CharacterFormData } from './CharacterEditDialog';

interface Character {
  name: string;
  voice?: { name?: string };
  visual?: {
    referenceImages?: { isPrimary?: boolean; url?: string }[];
    basePrompt?: string;
  };
  metadata?: { firstAppearance?: number };
}

interface Chapter {
  id: string;
}

interface CharacterLibrarySectionProps {
  characters?: Character[];
  chapters?: Chapter[];
  projectId?: string;
  regeneratingImage: string | null;
  regeneratingVoice: string | null;
  regeneratingPrompt: string | null;
  onRegenerateImage: (chapterId: string, charName: string) => void;
  onRegenerateVoice: (projectId: string, charName: string) => void;
  onRegeneratePrompt: (projectId: string, charName: string) => void;
  onPreviewCharacter: (data: { name: string; referenceImageUrl?: string; basePrompt?: string }) => void;
  onAddCharacter?: (data: { name: string; description?: string; type?: CharacterFormData['type']; traits?: string }) => Promise<void>;
}

export function CharacterLibrarySection({
  characters,
  chapters,
  projectId,
  regeneratingImage,
  regeneratingVoice,
  regeneratingPrompt,
  onRegenerateImage,
  onRegenerateVoice,
  onRegeneratePrompt,
  onPreviewCharacter,
  onAddCharacter,
}: CharacterLibrarySectionProps) {
  if (!characters?.length) {
    return (
      <section className="bg-[var(--bg-card)] rounded-[14px] border border-[var(--border-subtle)] p-6">
        <header className="flex items-center justify-between mb-4">
          <h2 className="text-xl m-0 text-[var(--text-primary)]">角色库 (0)</h2>
          {onAddCharacter && (
            <button
              className="px-4 py-2 bg-[var(--accent-primary)] text-white border-none rounded-lg text-base font-medium cursor-pointer whitespace-nowrap hover:opacity-90"
              onClick={() => {
                const name = prompt('请输入角色名称:');
                if (name?.trim()) {
                  onAddCharacter({ name: name.trim() });
                }
              }}
            >
              + 新增角色
            </button>
          )}
        </header>
        <p className="text-[var(--text-secondary)] text-center">暂无角色</p>
      </section>
    );
  }

  return (
    <section className="bg-[var(--bg-card)] rounded-[14px] border border-[var(--border-subtle)] p-6">
      <header className="flex items-center justify-between mb-4">
        <h2 className="text-xl m-0 text-[var(--text-primary)]">角色库 ({characters.length})</h2>
        {onAddCharacter && (
          <button
            className="px-4 py-2 bg-[var(--accent-primary)] text-white border-none rounded-lg text-base font-medium cursor-pointer whitespace-nowrap hover:opacity-90"
            onClick={() => {
              const name = prompt('请输入角色名称:');
              if (name?.trim()) {
                onAddCharacter({ name: name.trim() });
              }
            }}
          >
            + 新增角色
          </button>
        )}
      </header>
      <div className="flex flex-col gap-4">
        {characters.map((character) => {
          const primaryImage = character.visual?.referenceImages?.find((img) => img.isPrimary);

          return (
            <div key={character.name} className="flex gap-4 p-4 bg-[var(--bg-elevated)] rounded-xl">
              {primaryImage?.url ? (
                <img
                  src={primaryImage.url}
                  alt={character.name}
                  className="w-20 h-20 rounded-lg object-cover cursor-pointer"
                  onClick={() =>
                    onPreviewCharacter({
                      name: character.name,
                      referenceImageUrl: primaryImage.url,
                      basePrompt: character.visual?.basePrompt,
                    })
                  }
                />
              ) : (
                <div className="w-20 h-20 rounded-lg bg-[var(--bg-tertiary)] flex items-center justify-center text-[var(--text-secondary)] text-sm">
                  无图
                </div>
              )}

              <div className="flex-1 flex flex-col justify-center">
                <p className="text-lg font-semibold m-0 mb-1 text-[var(--text-primary)]">{character.name}</p>
                <p className="text-sm m-0 text-[var(--text-secondary)]">音色：{character.voice?.name || '未设置'}</p>
              </div>

              {chapters && chapters.length > 0 && (
                <div className="flex flex-col gap-2">
                  <button
                    onClick={() => onRegenerateImage(chapters[0].id, character.name)}
                    disabled={regeneratingImage === `${chapters[0].id}-${character.name}`}
                    className="px-3 py-2 bg-[var(--accent-primary)] text-white border-none rounded-lg text-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {regeneratingImage === `${chapters[0].id}-${character.name}` ? '生成中...' : '重新生成基准图'}
                  </button>
                  {projectId && (
                    <>
                      <button
                        onClick={() => onRegeneratePrompt(projectId, character.name)}
                        disabled={regeneratingPrompt === `${projectId}-${character.name}`}
                        className="px-3 py-2 bg-[var(--accent-primary)] text-white border-none rounded-lg text-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {regeneratingPrompt === `${projectId}-${character.name}` ? '生成中...' : '重新生成提示词'}
                      </button>
                      <button
                        onClick={() => onRegenerateVoice(projectId, character.name)}
                        disabled={regeneratingVoice === `${projectId}-${character.name}`}
                        className="px-3 py-2 bg-[var(--accent-secondary)] text-white border-none rounded-lg text-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {regeneratingVoice === `${projectId}-${character.name}` ? '生成中...' : '重新生成音色'}
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
