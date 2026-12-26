/* eslint-disable @typescript-eslint/no-require-imports */
// Applies schema.sql. The AWS database is private, so this also runs as a small
// Lambda inside the network. Locally: DATABASE_URL=... node db/migrate.cjs
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { Client } = require("pg");

exports.handler = async () => {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    await client.query(readFileSync(join(__dirname, "schema.sql"), "utf8"));
    const { rows } = await client.query(
      "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY 1",
    );
    return { tables: rows.map((r) => r.table_name) };
  } finally {
    await client.end();
  }
};

if (require.main === module) {
  exports.handler().then(console.log, (err) => { console.error(err); process.exit(1); });
}
