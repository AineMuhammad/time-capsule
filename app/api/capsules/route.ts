import { NextRequest, NextResponse } from "next/server";
import { encryptMessage } from "@/lib/crypto";
import { isValidEmail, validateMessage, validateRevealDate, ValidationError } from "@/lib/validation";
import { insertCapsule } from "@/lib/db";
import { isRateLimited, RATE_LIMIT_PER_IP_PER_DAY } from "@/lib/rateLimit";

export const dynamic = "force-dynamic";

function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim();
  }
  return req.headers.get("x-real-ip") ?? "unknown";
}

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    if (await isRateLimited(ip)) {
      return NextResponse.json(
        {
          error: `Too many capsules created from this address today. Limit is ${RATE_LIMIT_PER_IP_PER_DAY} per day — try again tomorrow.`,
        },
        { status: 429 }
      );
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
    }

    const { email, message, revealDate } = body as Record<string, unknown>;

    if (typeof email !== "string" || !isValidEmail(email)) {
      return NextResponse.json({ error: "A valid email address is required" }, { status: 400 });
    }
    if (typeof message !== "string") {
      return NextResponse.json({ error: "A message is required" }, { status: 400 });
    }
    if (typeof revealDate !== "string") {
      return NextResponse.json({ error: "A reveal date is required" }, { status: 400 });
    }

    const sanitizedMessage = validateMessage(message);
    const parsedDate = new Date(revealDate);
    validateRevealDate(parsedDate);

    const encrypted = encryptMessage(sanitizedMessage);
    await insertCapsule({
      email: email.trim().toLowerCase(),
      encryptedMessage: encrypted,
      revealDate: parsedDate.toISOString().slice(0, 10),
    });

    // Never echo the plaintext message back in the response.
    return NextResponse.json(
      { status: "sealed", revealDate: parsedDate.toISOString().slice(0, 10) },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof ValidationError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    console.error("Failed to create capsule:", err);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
