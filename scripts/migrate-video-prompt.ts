/**
 * 数据迁移脚本：为旧章节数据补充 videoPrompt
 * 
 * 使用方法：
 * npx tsx scripts/migrate-video-prompt.ts
 */

import mongoose from 'mongoose';
import { Project } from '../src/lib/db/models/Project';

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/pasai';

// 运镜描述映射（与 videoPrompt.ts 一致）
const MOTION_DESCRIPTIONS: Record<string, string> = {
  static: '固定镜头，画面稳定，细微动作',
  slow_pan: '镜头缓慢平移，展现环境细节',
  zoom_in: '镜头缓缓推进，聚焦主体表情',
  zoom_out: '镜头缓缓拉远，展现完整场景',
  pan_left: '镜头向左平移，跟随主体移动',
  pan_right: '镜头向右平移，跟随主体移动',
  pan_up: '镜头向上移动，展现高处细节',
  pan_down: '镜头向下移动，展现低处细节',
  dynamic: '动态运镜，电影感镜头运动，多角度切换',
};

// 质量描述
const QUALITY_DESC = '电影级画质，流畅动作，高清晰度，细节丰富';

/**
 * 从 prompt 构建 videoPrompt
 */
function buildVideoPrompt(prompt: string, motionType?: string): string {
  const motionDesc = MOTION_DESCRIPTIONS[motionType || 'static'] || MOTION_DESCRIPTIONS.static;

  // 添加动态效果描述（基于 prompt 内容推断）
  const dynamicEffects = extractDynamicEffects(prompt);

  // 组合：原 prompt + 运镜描述 + 动态效果 + 质量描述
  const parts = [prompt, motionDesc];
  if (dynamicEffects) {
    parts.push(dynamicEffects);
  }
  parts.push(QUALITY_DESC);

  return parts.join('。');
}

/**
 * 从 prompt 中提取/推断动态效果
 */
function extractDynamicEffects(prompt: string): string {
  const effects: string[] = [];

  // 基于关键词推断动态效果
  if (prompt.includes('香烟') || prompt.includes('青烟') || prompt.includes('烟雾')) {
    effects.push('青烟袅袅上升，缓缓飘散');
  }
  if (prompt.includes('烛火') || prompt.includes('烛光') || prompt.includes('灯火')) {
    effects.push('烛火摇曳，光影晃动');
  }
  if (prompt.includes('头发') || prompt.includes('发丝') || prompt.includes('发')) {
    effects.push('头发轻扬，发丝微动');
  }
  if (prompt.includes('衣') || prompt.includes('袍') || prompt.includes('裙')) {
    effects.push('衣摆轻扬，衣物随风微动');
  }
  if (prompt.includes('站') || prompt.includes('立')) {
    effects.push('自然站立，呼吸起伏');
  }
  if (prompt.includes('跪')) {
    effects.push('跪姿稳定，身体轻微起伏');
  }
  if (prompt.includes('坐')) {
    effects.push('坐姿端正，气息平稳');
  }
  if (prompt.includes('眼神') || prompt.includes('目光')) {
    effects.push('眼神坚定，目光如炬');
  }

  return effects.length > 0 ? effects.join('，') : '自然呼吸，细微动作';
}

async function migrate() {
  try {
    await mongoose.connect(MONGODB_URI);
    console.log('✅ 已连接到 MongoDB');

    const projects = await Project.find().lean(false);
    console.log(`📦 找到 ${projects.length} 个项目`);

    let totalScenes = 0;
    let migratedScenes = 0;

    for (const project of projects) {
      console.log(`\n处理项目：${project.name} (${project._id})`);

      for (const chapter of project.chapters) {
        if (!chapter.scenes || chapter.scenes.length === 0) {
          continue;
        }

        for (const scene of chapter.scenes) {
          totalScenes++;

          // 强制重新生成 videoPrompt（即使用户已经有）
          if (scene.shots?.[0]?.visual?.prompt) {
            const videoPrompt = buildVideoPrompt(scene.shots[0].visual.prompt, scene.shots[0].visual.motionType);
            scene.shots[0].visual.videoPrompt = videoPrompt;
            migratedScenes++;
            console.log(`  - 迁移场景 ${scene.order + 1}: ${videoPrompt.substring(0, 80)}...`);
          }
        }
      }

      // 保存项目
      await project.save();
    }

    console.log('\n========== 迁移完成 ==========');
    console.log(`总场景数：${totalScenes}`);
    console.log(`已迁移：${migratedScenes}`);
    console.log(`跳过（已有 videoPrompt）：${totalScenes - migratedScenes}`);
    console.log('================================\n');

    await mongoose.disconnect();
    console.log('✅ 已断开 MongoDB 连接');
  } catch (error) {
    console.error('❌ 迁移失败:', error);
    process.exit(1);
  }
}

migrate();
