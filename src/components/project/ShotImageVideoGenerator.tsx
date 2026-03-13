import { useState } from 'react';
import type { Scene } from '@/types/domain/scene';
import axios from 'axios';

interface ShotImageVideoGeneratorProps {
  scene: Scene;
  projectId: string;
  chapterId: string;
  onSceneUpdate: (updatedScene: Scene) => void;
}

export function ShotImageVideoGenerator({
  scene,
  projectId,
  chapterId,
  onSceneUpdate
}: ShotImageVideoGeneratorProps) {
  const [generatingShot, setGeneratingShot] = useState<{ shotIndex: number; type: 'image' | 'video' } | null>(null);
  const [progressMessage, setProgressMessage] = useState<string>('');

  const handleGenerateShotImage = async (shotIndex: number) => {
    if (!scene.shots || shotIndex >= scene.shots.length) return;

    const shot = scene.shots[shotIndex];
    if (!shot.visual?.prompt) {
      alert(`镜头 ${shotIndex + 1} 缺少图片提示词，无法生成图片`);
      return;
    }

    setGeneratingShot({ shotIndex, type: 'image' });
    setProgressMessage(`正在生成镜头 ${shotIndex + 1} 图片...`);

    try {
      const response = await axios.post('/api/shots/process', {
        projectId,
        chapterId,
        sceneId: scene.id,
        shotIndex,
        type: 'image'
      });

      if (response.data.success) {
        // 深度复制并更新
        const newShots = [...(scene.shots || [])];
        const targetShot = { ...newShots[shotIndex] };
        targetShot.assets = {
          ...(targetShot.assets || {}),
          imagePath: response.data.data.imageUrl,
          imageUrl: response.data.data.imageUrl
        };
        newShots[shotIndex] = targetShot;

        const updatedScene = { ...scene, shots: newShots };
        onSceneUpdate(updatedScene);

        setProgressMessage(`镜头 ${shotIndex + 1} 图片生成完成`);
      } else {
        throw new Error(response.data.error || '未知错误');
      }
    } catch (error) {
      console.error('生成镜头图片失败:', error);
      alert(`生成镜头 ${shotIndex + 1} 图片失败: ${(error as Error).message}`);
    } finally {
      setGeneratingShot(null);
    }
  };

  const handleGenerateShotVideo = async (shotIndex: number) => {
    if (!scene.shots || shotIndex >= scene.shots.length) return;

    const shot = scene.shots[shotIndex];
    if (!shot.visual?.videoPrompt) {
      alert(`镜头 ${shotIndex + 1} 缺少视频提示词，无法生成视频`);
      return;
    }

    // 检查是否已有图片
    if (!shot.assets?.imagePath) {
      alert(`镜头 ${shotIndex + 1} 需要先生成图片才能生成视频`);
      return;
    }

    setGeneratingShot({ shotIndex, type: 'video' });
    setProgressMessage(`正在生成镜头 ${shotIndex + 1} 视频...`);

    try {
      const response = await axios.post('/api/shots/process', {
        projectId,
        chapterId,
        sceneId: scene.id,
        shotIndex,
        type: 'video'
      });

      if (response.data.success) {
        // 深度复制并更新
        const newShots = [...(scene.shots || [])];
        const targetShot = { ...newShots[shotIndex] };
        targetShot.assets = {
          ...(targetShot.assets || {}),
          videoPath: response.data.data.videoUrl,
          videoUrl: response.data.data.videoUrl
        };
        newShots[shotIndex] = targetShot;

        const updatedScene = { ...scene, shots: newShots };
        onSceneUpdate(updatedScene);

        setProgressMessage(`镜头 ${shotIndex + 1} 视频生成完成`);
      } else {
        throw new Error(response.data.error || '未知错误');
      }
    } catch (error) {
      console.error('生成镜头视频失败:', error);
      alert(`生成镜头 ${shotIndex + 1} 视频失败: ${(error as Error).message}`);
    } finally {
      setGeneratingShot(null);
    }
  };

  const handleRegenerateShotImage = async (shotIndex: number) => {
    // 删除现有图片并重新生成
    const newShots = [...(scene.shots || [])];
    const targetShot = { ...newShots[shotIndex] };
    if (targetShot.assets) {
      const newAssets = { ...targetShot.assets };
      delete newAssets.imagePath;
      delete newAssets.imageUrl;
      targetShot.assets = newAssets;
    }
    newShots[shotIndex] = targetShot;

    const updatedScene = { ...scene, shots: newShots };
    onSceneUpdate(updatedScene);
    await handleGenerateShotImage(shotIndex);
  };

  const handleRegenerateShotVideo = async (shotIndex: number) => {
    // 删除现有视频并重新生成
    const newShots = [...(scene.shots || [])];
    const targetShot = { ...newShots[shotIndex] };
    if (targetShot.assets) {
      const newAssets = { ...targetShot.assets };
      delete newAssets.videoPath;
      delete newAssets.videoUrl;
      targetShot.assets = newAssets;
    }
    newShots[shotIndex] = targetShot;

    const updatedScene = { ...scene, shots: newShots };
    onSceneUpdate(updatedScene);
    await handleGenerateShotVideo(shotIndex);
  };

  if (!scene.shots || scene.shots.length === 0) {
    return (
      <div className="p-4 text-center text-gray-500">
        当前场景没有镜头数据
      </div>
    );
  }

  return (
    <div className="p-4">
      <h3 className="text-lg font-semibold mb-4">镜头级别图片/视频生成</h3>

      {progressMessage && (
        <div className="mb-4 p-2 bg-blue-100 text-blue-800 rounded text-sm">
          {progressMessage}
        </div>
      )}

      <div className="space-y-4">
        {scene.shots.map((shot, index) => (
          <div
            key={`${scene.id}-${index}`}
            className="border border-gray-200 rounded-lg p-4 bg-white"
          >
            <div className="flex justify-between items-start mb-2">
              <div className="flex-1">
                <h4 className="font-medium">镜头 {index + 1} ({shot.type})</h4>
                <div className="flex gap-2 mt-1">
                  <span className="text-xs px-2 py-0.5 bg-gray-100 rounded text-gray-600">
                    {(shot.characterNames && shot.characterNames[0]) || '无角色'}
                  </span>
                  <span className="text-xs px-2 py-0.5 bg-gray-100 rounded text-gray-600">
                    {((shot.actualDuration || shot.estimatedDuration || 2000) / 1000).toFixed(1)}s
                  </span>
                </div>
              </div>

              {/* 预览图/视频 */}
              <div className="w-32 h-18 bg-gray-100 rounded overflow-hidden flex items-center justify-center border border-gray-200">
                {shot.assets?.videoUrl || shot.assets?.videoPath ? (
                  <video
                    src={shot.assets.videoUrl || shot.assets.videoPath}
                    className="w-full h-full object-cover"
                  />
                ) : shot.assets?.imageUrl || shot.assets?.imagePath ? (
                  <img
                    src={shot.assets.imageUrl || shot.assets.imagePath}
                    alt={`Shot ${index + 1}`}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-[10px] text-gray-400">无内容</span>
                )}
              </div>
            </div>

            <p className="text-sm text-gray-600 mb-3 line-clamp-2">
              <span className="font-medium">视觉提示:</span> {shot.visual.prompt}
            </p>

            <div className="flex gap-2 flex-wrap items-center">
              {/* 图片生成按钮 */}
              <button
                onClick={() => shot.assets?.imagePath ? handleRegenerateShotImage(index) : handleGenerateShotImage(index)}
                disabled={generatingShot?.shotIndex === index}
                className={`px-3 py-1.5 text-sm rounded-md transition-all ${shot.assets?.imagePath
                  ? 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  : 'bg-blue-500 text-white hover:bg-blue-600'
                  } disabled:opacity-50 disabled:cursor-not-allowed`}
              >
                {generatingShot?.shotIndex === index && generatingShot?.type === 'image'
                  ? '生成中...'
                  : shot.assets?.imagePath ? '重做图片' : '生成图片'}
              </button>

              {/* 视频生成按钮 */}
              <button
                onClick={() => shot.assets?.videoPath ? handleRegenerateShotVideo(index) : handleGenerateShotVideo(index)}
                disabled={
                  generatingShot?.shotIndex === index ||
                  !shot.assets?.imagePath
                }
                className={`px-3 py-1.5 text-sm rounded-md transition-all ${shot.assets?.videoPath
                  ? 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  : shot.assets?.imagePath
                    ? 'bg-purple-500 text-white hover:bg-purple-600'
                    : 'bg-gray-200 text-gray-400'
                  } disabled:opacity-50 disabled:cursor-not-allowed`}
              >
                {generatingShot?.shotIndex === index && generatingShot?.type === 'video'
                  ? '生成中...'
                  : shot.assets?.videoPath ? '重做视频' : '生成视频'}
              </button>

              {/* 显示当前状态 */}
              <div className="ml-auto flex gap-2">
                {shot.assets?.imagePath && (
                  <span className="flex items-center text-[10px] text-green-600 bg-green-50 px-1.5 py-0.5 rounded">
                    <svg className="w-3 h-3 mr-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                    </svg>
                    图片已生成
                  </span>
                )}
                {shot.assets?.videoPath && (
                  <span className="flex items-center text-[10px] text-purple-600 bg-purple-50 px-1.5 py-0.5 rounded">
                    <svg className="w-3 h-3 mr-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                    </svg>
                    视频已生成
                  </span>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}