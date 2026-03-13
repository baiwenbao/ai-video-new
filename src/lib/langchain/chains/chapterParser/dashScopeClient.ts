/**
 * DashScope API 直接调用工具
 * 
 * 由于 LangChain ChatOpenAI 无法正确配置 DashScope 的 baseURL，
 * 我们直接使用 axios 调用 DashScope API
 */

import axios from 'axios';

const BASE_URL = 'https://coding.dashscope.aliyuncs.com/v1';

export interface DashScopeMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

export interface DashScopeOptions {
  model?: string;
  maxTokens?: number;
  temperature?: number;
  topP?: number;
  timeout?: number;
}

/**
 * 调用 DashScope API
 * 
 * @param messages - 消息数组
 * @param options - 配置选项
 * @returns API 响应数据
 */
export async function callDashScope(
  messages: DashScopeMessage[],
  options: DashScopeOptions = {}
): Promise<string> {
  const apiKey = process.env.DASHSCOPE_API_KEY;
  const model = options.model || process.env.DASHSCOPE_MODEL || 'qwen3.5-plus';
  const maxTokens = options.maxTokens || 4000;
  const temperature = options.temperature ?? 0.7;
  const topP = options.topP ?? 0.9;
  const timeout = options.timeout || 300000; // 默认 5 分钟

  if (!apiKey) {
    throw new Error('DASHSCOPE_API_KEY 未配置');
  }

  try {
    const response = await axios.post(`${BASE_URL}/chat/completions`, {
      model: model,
      messages: messages,
      max_tokens: maxTokens,
      temperature: temperature,
      top_p: topP,
    }, {
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      timeout: timeout,
    });

    return response.data.choices[0].message.content;
  } catch (error) {
    if (axios.isAxiosError(error)) {
      if (error.code === 'ECONNABORTED') {
        throw new Error(`DashScope API 超时（${timeout}ms）`);
      }
      throw new Error(`DashScope API 错误：${error.response?.status || 'Unknown'} - ${error.response?.data?.message || error.message}`);
    }
    throw error;
  }
}

/**
 * 从响应内容中提取 JSON
 * 
 * @param content - API 响应内容
 * @returns 解析后的 JSON 对象
 */
export function extractJsonFromContent(content: string): any {
  const jsonMatch = content.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    throw new Error(`未找到 JSON: ${content.substring(0, 200)}...`);
  }
  return JSON.parse(jsonMatch[0]);
}
