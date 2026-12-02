export type ModelOption = { id: string; label: string; tier: 'fast' | 'pro' };

export const MODEL_OPTIONS: ModelOption[] = [
  { id: 'google/gemini-2.5-flash', label: 'Gemini 2.5 Flash', tier: 'fast' },
  { id: 'openai/gpt-4o-mini', label: 'GPT-4o mini', tier: 'fast' },
  { id: 'anthropic/claude-3.7-sonnet', label: 'Claude 3.7 Sonnet', tier: 'pro' },
  { id: 'openai/gpt-4o', label: 'GPT-4o', tier: 'pro' },
  { id: 'deepseek/deepseek-r1', label: 'DeepSeek R1', tier: 'pro' },
];

export function routeModel(prompt: string): string {
  const complex = prompt.length > 700 || /\b(explain|debug|architect|prove|derive|multi.?step|analy[sz]e)\b/i.test(prompt);
  return complex ? 'anthropic/claude-3.7-sonnet' : 'google/gemini-2.5-flash';
}
