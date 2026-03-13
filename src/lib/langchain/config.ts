import { ChatOpenAI } from '@langchain/openai';

const DASHSCOPE_BASE_URL = 'https://coding.dashscope.aliyuncs.com/v1';

interface LLMConfig {
  temperature: number;
  topP: number;
  maxTokens: number;
  presencePenalty: number;
  frequencyPenalty: number;
  timeout: number;
}

function getLLMConfig(): LLMConfig {
  return {
    temperature: 0.7,
    topP: 0.9,
    maxTokens: 4000,
    presencePenalty: 0,
    frequencyPenalty: 0,
    timeout: 120000,
  };
}

function getApiKey(): string {
  const fs = require('fs');
  const path = require('path');
  const logFile = path.join(process.cwd(), 'parse-getllm.log');
  const ts = new Date().toISOString();
  
  const key = process.env.DASHSCOPE_API_KEY;
  fs.appendFileSync(logFile, `[${ts}] [getApiKey] DASHSCOPE_API_KEY from env: ${key ? key.substring(0, 10) + '...' : 'undefined'}\n`);
  
  if (!key) {
    throw new Error('DASHSCOPE_API_KEY is required');
  }
  return key;
}

let _llm: ChatOpenAI | null = null;

export function getLLM(): ChatOpenAI {
  if (!_llm) {
    const modelId = process.env.DASHSCOPE_MODEL || 'qwen3.5-plus';
    const config = getLLMConfig();
    const apiKey = getApiKey();

    // 使用 configuration 传递 baseURL
    _llm = new ChatOpenAI({
      model: modelId,
      temperature: config.temperature,
      topP: config.topP,
      maxTokens: config.maxTokens,
      presencePenalty: config.presencePenalty,
      frequencyPenalty: config.frequencyPenalty,
      apiKey: apiKey,
      configuration: {
        baseURL: DASHSCOPE_BASE_URL,
        dangerouslyAllowBrowser: true,
      },
      timeout: config.timeout,
    });
  }
  return _llm;
}

export const llm = new Proxy({} as ChatOpenAI, {
  get(_target, prop) {
    const instance = getLLM();
    const value = instance[prop as keyof ChatOpenAI];
    if (typeof value === 'function') {
      return value.bind(instance);
    }
    return value;
  },
});

/**
 * 获取当前 LLM 配置（用于调试和日志）
 */
export function getCurrentLLMConfig(): LLMConfig {
  return getLLMConfig();
}
