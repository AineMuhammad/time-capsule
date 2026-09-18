import { describe, expect, it, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const insertCapsule = vi.fn(async () => ({ id: "test-id", deliveryToken: "test-token" }));
const isRateLimited = vi.fn(async () => false);

vi.mock("@/lib/db", () => ({
  insertCapsule: (...args: unknown[]) => insertCapsule(...args),
}));

vi.mock("@/lib/rateLimit", () => ({
  isRateLimited: (...args: unknown[]) => isRateLimited(...args),
  RATE_LIMIT_PER_IP_PER_DAY: 5,
}));

const { POST } = await import("@/app/api/capsules/route");

function makeRequest(body: unknown, ip = "127.0.0.1") {
  return new NextRequest("http://localhost:3000/api/capsules", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": ip },
    body: JSON.stringify(body),
  });
}

describe("POST /api/capsules", () => {
  beforeEach(() => {
    insertCapsule.mockClear();
    isRateLimited.mockClear();
    isRateLimited.mockResolvedValue(false);
  });

  it("rejects a reveal date in the past", async () => {
    const res = await POST(
      makeRequest({
        email: "future.me@example.com",
        message: "Hello from the past.",
        revealDate: "2020-01-01",
      })
    );
    expect(res.status).toBe(400);
    expect(insertCapsule).not.toHaveBeenCalled();
  });

  it("rejects a reveal date more than 5 years out", async () => {
    const farFuture = new Date();
    farFuture.setFullYear(farFuture.getFullYear() + 6);

    const res = await POST(
      makeRequest({
        email: "future.me@example.com",
        message: "Way too far out.",
        revealDate: farFuture.toISOString().slice(0, 10),
      })
    );
    expect(res.status).toBe(400);
    expect(insertCapsule).not.toHaveBeenCalled();
  });

  it("accepts a valid capsule and never echoes the plaintext message", async () => {
    const oneYearOut = new Date();
    oneYearOut.setFullYear(oneYearOut.getFullYear() + 1);

    const res = await POST(
      makeRequest({
        email: "future.me@example.com",
        message: "A perfectly valid message.",
        revealDate: oneYearOut.toISOString().slice(0, 10),
      })
    );
    const data = await res.json();

    expect(res.status).toBe(201);
    expect(data.status).toBe("sealed");
    expect(JSON.stringify(data)).not.toContain("A perfectly valid message");
    expect(insertCapsule).toHaveBeenCalledTimes(1);
  });

  it("returns 429 once the rate limiter reports the IP is over its limit", async () => {
    isRateLimited.mockResolvedValue(true);

    const oneYearOut = new Date();
    oneYearOut.setFullYear(oneYearOut.getFullYear() + 1);

    const res = await POST(
      makeRequest({
        email: "future.me@example.com",
        message: "One too many.",
        revealDate: oneYearOut.toISOString().slice(0, 10),
      })
    );

    expect(res.status).toBe(429);
    expect(insertCapsule).not.toHaveBeenCalled();
  });
});
