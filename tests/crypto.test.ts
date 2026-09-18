import { describe, expect, it } from "vitest";
import { encryptMessage, decryptMessage } from "@/lib/crypto";

describe("crypto", () => {
  it("round-trips a message through encryption and decryption", () => {
    const plaintext = "Dear future me, I hope you finally learned to play the piano.";
    const encrypted = encryptMessage(plaintext);
    expect(encrypted).not.toBe(plaintext);
    expect(decryptMessage(encrypted)).toBe(plaintext);
  });

  it("produces different ciphertext for the same plaintext (random IV)", () => {
    const plaintext = "Same message, different day.";
    const a = encryptMessage(plaintext);
    const b = encryptMessage(plaintext);
    expect(a).not.toBe(b);
  });

  it("fails to decrypt a tampered payload", () => {
    const encrypted = encryptMessage("Something important.");
    const [iv, tag, data] = encrypted.split(".");
    const tampered = [iv, tag, Buffer.from("tampered-data").toString("base64")].join(".");
    expect(() => decryptMessage(tampered)).toThrow();
  });
});
