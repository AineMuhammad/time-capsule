import { Pool, type QueryResultRow } from "pg";

let pool: Pool | null = null;

function getPool(): Pool {
  if (!pool) {
    const connectionString = process.env.POSTGRES_URL;
    if (!connectionString) {
      throw new Error("POSTGRES_URL environment variable is not set");
    }
    pool = new Pool({ connectionString });
  }
  return pool;
}

/**
 * Tagged-template query helper (mirrors the @vercel/postgres `sql` API) so
 * call sites read like plain SQL while values are passed as real parameters,
 * not string-interpolated. Works against any standard Postgres — a local
 * container, Neon, or the Vercel Postgres integration.
 */
export async function sql<T extends QueryResultRow = QueryResultRow>(
  strings: TemplateStringsArray,
  ...values: unknown[]
): Promise<{ rows: T[] }> {
  let text = strings[0];
  for (let i = 0; i < values.length; i++) {
    text += `$${i + 1}${strings[i + 1]}`;
  }
  const result = await getPool().query<T>(text, values);
  return { rows: result.rows };
}
