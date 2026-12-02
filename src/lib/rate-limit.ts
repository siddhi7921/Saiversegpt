import { Redis } from '@upstash/redis';
import { Ratelimit } from '@upstash/ratelimit';

let limiter: Ratelimit | undefined;
function getLimiter() {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return undefined;
  limiter ??= new Ratelimit({ redis: new Redis({ url, token }), limiter: Ratelimit.slidingWindow(15, '1 m'), prefix: 'saiverse:api' });
  return limiter;
}

export async function enforceRateLimit(key: string) {
  const instance = getLimiter();
  if (!instance) return { success: true, remaining: 15 };
  return instance.limit(key);
}
