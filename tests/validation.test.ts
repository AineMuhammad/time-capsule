import { describe, expect, it } from "vitest";
import {
  MAX_MESSAGE_LENGTH,
  MAX_YEARS_OUT,
  ValidationError,
  sanitizeMessage,
  validateMessage,
  validateRevealDate,
  isValidEmail,
} from "@/lib/validation";

describe("validateRevealDate", () => {
  const now = new Date("2026-09-18T12:00:00Z");

  it("rejects a reveal date in the past", () => {
    const past = new Date("2020-01-01T00:00:00Z");
    expect(() => validateRevealDate(past, now)).toThrow(ValidationError);
  });

  it("rejects today's date (not strictly in the future)", () => {
    const today = new Date("2026-09-18T00:00:00Z");
    expect(() => validateRevealDate(today, now)).toThrow(ValidationError);
  });

  it("rejects a reveal date more than 5 years out", () => {
    const tooFar = new Date(now);
    tooFar.setUTCFullYear(tooFar.getUTCFullYear() + MAX_YEARS_OUT);
    tooFar.setUTCDate(tooFar.getUTCDate() + 1);
    expect(() => validateRevealDate(tooFar, now)).toThrow(ValidationError);
  });

  it("accepts a reveal date within the valid window", () => {
    const validDate = new Date("2027-01-01T00:00:00Z");
    expect(() => validateRevealDate(validDate, now)).not.toThrow();
  });

  it("accepts a reveal date exactly at the 5 year boundary", () => {
    const boundary = new Date(now);
    boundary.setUTCFullYear(boundary.getUTCFullYear() + MAX_YEARS_OUT);
    expect(() => validateRevealDate(boundary, now)).not.toThrow();
  });
});

describe("validateMessage / sanitizeMessage", () => {
  it("strips HTML tags from the message", () => {
    const sanitized = sanitizeMessage("Hello <script>alert('x')</script> world");
    expect(sanitized).not.toMatch(/[<>]/);
    expect(sanitized).toContain("Hello");
    expect(sanitized).toContain("world");
  });

  it("rejects a message over the max length", () => {
    const tooLong = "a".repeat(MAX_MESSAGE_LENGTH + 1);
    expect(() => validateMessage(tooLong)).toThrow(ValidationError);
  });

  it("rejects an empty or whitespace-only message", () => {
    expect(() => validateMessage("   ")).toThrow(ValidationError);
  });

  it("accepts a valid message within the limit", () => {
    const message = "A perfectly reasonable message.";
    expect(validateMessage(message)).toBe(message);
  });
});

describe("isValidEmail", () => {
  it("accepts a well-formed email", () => {
    expect(isValidEmail("future.me@example.com")).toBe(true);
  });

  it("rejects a malformed email", () => {
    expect(isValidEmail("not-an-email")).toBe(false);
  });
});
