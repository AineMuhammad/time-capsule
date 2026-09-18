import { NextResponse } from "next/server";
import { countUndelivered } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const waiting = await countUndelivered();
    return NextResponse.json({ waiting });
  } catch (err) {
    console.error("Failed to count capsules:", err);
    return NextResponse.json({ waiting: 0 });
  }
}
