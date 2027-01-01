import { Pool, defaults, types } from "pg";

// "timestamp" columns hold UTC. Say so explicitly, or pg assumes the machine's own
// timezone and dates shift whenever that isn't UTC.
types.setTypeParser(types.builtins.TIMESTAMP, (value) => new Date(`${value.replace(" ", "T")}Z`));
defaults.parseInputDatesAsUTC = true;

// Kept on globalThis so dev hot-reloads reuse one pool instead of leaking them.
const globalForDb = globalThis as unknown as { pgPool?: Pool };

function getPool(): Pool {
  if (!globalForDb.pgPool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new Error("DATABASE_URL is not set");
    // Small per-instance pool: every Lambda instance opens its own.
    const pool = new Pool({ connectionString, max: 5, idleTimeoutMillis: 10_000, connectionTimeoutMillis: 10_000 });
    // A dropped idle connection emits here; unhandled, it would crash the process.
    pool.on("error", (err) => console.error("Idle database connection dropped:", err.message));
    globalForDb.pgPool = pool;
  }
  return globalForDb.pgPool;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any>;

// Two call forms, both parameterised:
//   sql`SELECT * FROM "Tag" WHERE id = ${id}`
//   sql('SELECT * FROM "Tag" WHERE id = $1', [id])
export async function sql(query: TemplateStringsArray | string, ...values: unknown[]): Promise<Row[]> {
  const [text, params] =
    typeof query === "string"
      ? [query, (values[0] as unknown[] | undefined) ?? []]
      : [query.reduce((acc, part, i) => `${acc}$${i}${part}`), values];
  const result = await getPool().query(text, params);
  return result.rows;
}
