import { incrementRateLimitCount } from "@/lib/db";

export const RATE_LIMIT_PER_IP_PER_DAY = 5;

/**
 * Increments the request counter for this IP/day and reports whether the
 * caller has exceeded RATE_LIMIT_PER_IP_PER_DAY. Backed by the rate_limits
 * table so the limit holds across serverless function instances.
 */
export async function isRateLimited(ip: string): Promise<boolean> {
  const count = await incrementRateLimitCount(ip);
  return count > RATE_LIMIT_PER_IP_PER_DAY;
}
