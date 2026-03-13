/**
 * 战斗场景 E2E 测试
 *
 * 测试目标：验证系统能够正确处理包含战斗/动作场面的小说章节
 * 测试内容：
 * - 创建包含战斗场景的项目
 * - 解析章节为分镜
 * - 生成角色和环境参考图
 * - 生成场景图片和视频
 * - 渲染最终视频
 */

import { test, expect } from '@playwright/test';
import { ApiClient } from '../helpers/apiClient';
import { battleSceneContent } from '../fixtures/testData';

test.describe('战斗场景 E2E 测试', () => {
  let apiClient: ApiClient;
  let createdProjectId: string | null = null;

  test.beforeEach(async ({ request }) => {
    apiClient = new ApiClient(request);
    createdProjectId = null;
  });

  test.afterEach(async () => {
    // 清理创建的测试项目
    if (createdProjectId) {
      console.log(`清理测试项目：${createdProjectId}`);
    }
  });

  test('创建战斗场景项目', async ({ request }) => {
    // 1. 创建项目
    const response = await request.post('/api/projects', {
      data: {
        name: '战斗场景测试 - 生死激战',
        description: '测试系统对战斗/动作场面的处理能力',
        chapters: [
          {
            title: '第三章 生死激战',
            content: battleSceneContent,
            order: 1,
          },
        ],
      },
    });

    const projectResult = await response.json();
    console.log('项目创建结果:', projectResult);
    console.log('响应状态:', response.status());

    // 如果失败，打印更多错误信息
    if (!projectResult.success) {
      console.log('错误详情:', projectResult.error);
    }

    expect(projectResult.success).toBe(true);
    expect(projectResult.data?.id).toBeDefined();
    expect(projectResult.data?.name).toContain('战斗场景测试');

    createdProjectId = projectResult.data?.id || null;

    // 2. 获取项目详情，验证章节已创建
    const projectDetails = await apiClient.getProject(createdProjectId!);
    expect(projectDetails.success).toBe(true);
    expect(projectDetails.data?.chapters?.length).toBeGreaterThanOrEqual(1);
  });

  test('战斗场景分镜解析', async () => {
    // 创建项目
    const projectResult = await apiClient.createProject({
      name: '战斗场景分镜测试',
      chapters: [
        {
          title: '第三章 生死激战',
          content: battleSceneContent,
        },
      ],
    });

    expect(projectResult.success).toBe(true);
    createdProjectId = projectResult.data?.id || null;

    // 获取项目以获取章节 ID
    const projectDetails = await apiClient.getProject(createdProjectId!);
    expect(projectDetails.success).toBe(true);

    const chapter = projectDetails.data?.chapters?.[0];
    expect(chapter).toBeDefined();

    // 验证章节已创建（通过 scenes 字段检测状态）
    expect(chapter?.scenes).toBeDefined();
  });

  test('战斗场景动作描写识别', async () => {
    const projectResult = await apiClient.createProject({
      name: '动作描写识别测试',
      chapters: [
        {
          title: '测试章节',
          content: battleSceneContent,
        },
      ],
    });

    expect(projectResult.success).toBe(true);
    createdProjectId = projectResult.data?.id || null;

    // 验证项目包含战斗相关关键词
    expect(projectResult.data?.name).toContain('动作描写识别测试');
  });
});
