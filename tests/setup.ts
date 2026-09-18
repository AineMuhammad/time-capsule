import crypto from "crypto";

// Deterministic-length test key (32 bytes / 64 hex chars) — not a real secret.
process.env.ENCRYPTION_KEY = crypto.randomBytes(32).toString("hex");
process.env.POSTGRES_URL = process.env.POSTGRES_URL ?? "postgres://test:test@localhost:5432/test";
