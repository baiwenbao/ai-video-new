/**
 * 等待条件满足或超时
 */
export async function waitForCondition(
  condition: () => Promise<boolean>,
  options: {
    timeout?: number;
    interval?: number;
    timeoutMessage?: string;
  } = {}
): Promise<void> {
  const { timeout = 60000, interval = 2000, timeoutMessage = '条件等待超时' } = options;
  
  const startTime = Date.now();
  
  while (true) {
    if (await condition()) {
      return;
    }
    
    if (Date.now() - startTime > timeout) {
      throw new Error(timeoutMessage);
    }
    
    await sleep(interval);
  }
}

/**
 * 等待指定时间
 */
export function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * 等待章节处理完成
 */
export async function waitForChapterCompletion(
  getStatus: () => Promise<{ status: string; error?: string }>,
  options: { timeout?: number } = {}
): Promise<{ success: boolean; error?: string }> {
  const { timeout = 300000 } = options; // 5分钟超时
  
  try {
    await waitForCondition(
      async () => {
        const result = await getStatus();
        return result.status === 'completed' || result.status === 'error';
      },
      { timeout, interval: 5000, timeoutMessage: '章节处理超时' }
    );
    
    const result = await getStatus();
    return {
      success: result.status === 'completed',
      error: result.error,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : '等待超时',
    };
  }
}

/**
 * 生成唯一测试标识
 */
export function generateTestId(): string {
  return `test_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * 清理测试项目
 */
export async function cleanupTestProjects(
  deleteProject: (id: string) => Promise<void>,
  projectIds: string[]
): Promise<void> {
  for (const id of projectIds) {
    try {
      await deleteProject(id);
    } catch {
      // 忽略清理错误
    }
  }
}
