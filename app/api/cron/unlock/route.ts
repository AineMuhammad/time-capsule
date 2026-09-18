import { NextRequest, NextResponse } from "next/server";
import { getDueCapsules, markDelivered } from "@/lib/db";
import { decryptMessage } from "@/lib/crypto";
import { sendCapsuleEmail } from "@/lib/email";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Runs daily via Vercel Cron (see vercel.json). Vercel automatically sends
 * "Authorization: Bearer $CRON_SECRET" on cron-triggered requests when
 * CRON_SECRET is set, which we verify below.
 */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (secret) {
    const authHeader = req.headers.get("authorization");
    if (authHeader !== `Bearer ${secret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  const due = await getDueCapsules();
  let delivered = 0;
  const failedIds: string[] = [];

  for (const capsule of due) {
    try {
      const message = decryptMessage(capsule.message);
      await sendCapsuleEmail({
        to: capsule.email,
        message,
        createdAt: capsule.created_at,
        deliveryToken: capsule.delivery_token,
      });
      await markDelivered(capsule.id);
      delivered += 1;
    } catch (err) {
      console.error(`Failed to deliver capsule ${capsule.id}:`, err);
      failedIds.push(capsule.id);
    }
  }

  return NextResponse.json({ checked: due.length, delivered, failed: failedIds.length });
}
