import { describe, expect, it, vi, beforeEach } from "vitest";

const counts = new Map<string, number>();

vi.mock("@/lib/db", () => ({
  incrementRateLimitCount: vi.fn(async (ip: string) => {
    const next = (counts.get(ip) ?? 0) + 1;
    counts.set(ip, next);
    return next;
  }),
}));

import { isRateLimited, RATE_LIMIT_PER_IP_PER_DAY } from "@/lib/rateLimit";

describe("isRateLimited", () => {
  beforeEach(() => {
    counts.clear();
  });

  it("allows up to the daily limit for a single IP", async () => {
    const ip = "1.2.3.4";
    for (let i = 0; i < RATE_LIMIT_PER_IP_PER_DAY; i++) {
      expect(await isRateLimited(ip)).toBe(false);
    }
  });

  it("blocks requests once the daily limit is exceeded", async () => {
    const ip = "5.6.7.8";
    for (let i = 0; i < RATE_LIMIT_PER_IP_PER_DAY; i++) {
      await isRateLimited(ip);
    }
    expect(await isRateLimited(ip)).toBe(true);
  });

  it("tracks separate IPs independently", async () => {
    const ipA = "9.9.9.9";
    const ipB = "10.10.10.10";
    for (let i = 0; i < RATE_LIMIT_PER_IP_PER_DAY; i++) {
      await isRateLimited(ipA);
    }
    expect(await isRateLimited(ipA)).toBe(true);
    expect(await isRateLimited(ipB)).toBe(false);
  });
});
