import { sql } from "@vercel/postgres";
import { randomUUID } from "crypto";

export interface CapsuleRecord {
  id: string;
  email: string;
  message: string; // encrypted payload, never plaintext
  reveal_date: string;
  created_at: string;
  delivered_at: string | null;
  delivery_token: string;
}

export async function insertCapsule(params: {
  email: string;
  encryptedMessage: string;
  revealDate: string;
}): Promise<{ id: string; deliveryToken: string }> {
  const id = randomUUID();
  const deliveryToken = randomUUID();

  await sql`
    insert into capsules (id, email, message, reveal_date, delivery_token)
    values (${id}, ${params.email}, ${params.encryptedMessage}, ${params.revealDate}, ${deliveryToken})
  `;

  return { id, deliveryToken };
}

export async function countUndelivered(): Promise<number> {
  const { rows } = await sql`select count(*)::int as count from capsules where delivered_at is null`;
  return rows[0]?.count ?? 0;
}

export async function getDueCapsules(): Promise<CapsuleRecord[]> {
  const { rows } = await sql`
    select id, email, message, reveal_date, created_at, delivered_at, delivery_token
    from capsules
    where delivered_at is null and reveal_date <= current_date
  `;
  return rows as CapsuleRecord[];
}

export async function markDelivered(id: string): Promise<void> {
  await sql`update capsules set delivered_at = now() where id = ${id}`;
}

export async function getCapsuleByToken(token: string): Promise<CapsuleRecord | null> {
  const { rows } = await sql`
    select id, email, message, reveal_date, created_at, delivered_at, delivery_token
    from capsules
    where delivery_token = ${token}
    limit 1
  `;
  return (rows[0] as CapsuleRecord | undefined) ?? null;
}

/**
 * Atomically increments today's request count for an IP and returns the new
 * total. Uses an upsert so concurrent serverless invocations stay correct.
 */
export async function incrementRateLimitCount(ip: string): Promise<number> {
  const { rows } = await sql`
    insert into rate_limits (ip, day, count)
    values (${ip}, current_date, 1)
    on conflict (ip, day) do update set count = rate_limits.count + 1
    returning count
  `;
  return rows[0]?.count ?? 1;
}
