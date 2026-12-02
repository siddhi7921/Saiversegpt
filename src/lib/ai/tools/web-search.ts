import { z } from 'zod';

const TavilyResponse = z.object({
  results: z.array(z.object({ title: z.string(), url: z.string().url(), content: z.string() })).default([]),
});

export async function searchWeb(query: string) {
  const key = process.env.TAVILY_API_KEY;
  if (!key) throw new Error('Web search is not configured. Set TAVILY_API_KEY.');
  const response = await fetch('https://api.tavily.com/search', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ api_key: key, query, max_results: 5, search_depth: 'basic' }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new Error(`Search provider returned ${response.status}`);
  const data = TavilyResponse.parse(await response.json());
  return data.results.map(({ title, url, content }) => ({ title, url, snippet: content }));
}
