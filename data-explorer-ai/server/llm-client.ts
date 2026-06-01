import OpenAI from 'openai';

export function isOpenRouterKey(apiKey?: string): boolean {
  return Boolean(apiKey?.startsWith('sk-or-'));
}

export function createLlmClient(apiKey: string): OpenAI {
  const useOpenRouter =
    isOpenRouterKey(apiKey) || process.env.OPENAI_BASE_URL?.includes('openrouter.ai');

  const baseURL =
    process.env.OPENAI_BASE_URL ||
    (useOpenRouter ? 'https://openrouter.ai/api/v1' : undefined);

  return new OpenAI({
    apiKey,
    baseURL,
    defaultHeaders: useOpenRouter
      ? {
          'HTTP-Referer': process.env.OPENROUTER_SITE_URL || 'http://localhost:5176',
          'X-Title': process.env.OPENROUTER_APP_NAME || 'Data Explorer AI',
        }
      : undefined,
  });
}

export function resolveModel(apiKey: string, model?: string): string {
  const configured = model || process.env.OPENAI_MODEL || 'gpt-4o-mini';

  if (isOpenRouterKey(apiKey) && !configured.includes('/')) {
    return `openai/${configured}`;
  }

  return configured;
}
