import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "pg";

type RlsIssue = {
  table_name: string;
  issue: string;
  details: string;
};

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const migrationsDir = path.join(rootDir, "migrations");

const rawCandidates = [
  process.env.SUPABASE_DB_URL,
  process.env.POSTGRES_URL,
  process.env.DATABASE_URL,
];
const databaseUrl =
  rawCandidates.find((u) => u && /^postgres(ql)?:\/\//i.test(u.trim()))?.trim() || "";
const only = process.argv.find((arg) => arg.startsWith("--only="))?.split("=")[1];

async function main(): Promise<number> {
  if (!databaseUrl) {
    console.error(
      "[migrate] Missing DATABASE_URL (or SUPABASE_DB_URL/POSTGRES_URL).\n" +
        "Use the Supabase pooled connection string with the database password, then re-run:\n" +
        "  $env:DATABASE_URL=\"postgresql://postgres.<project>:<password>@...\"; npm run db:migrate"
    );
    return 1;
  }

  const files = fs
    .readdirSync(migrationsDir)
    .filter((file) => /^\d{3}_.*\.sql$/.test(file))
    .sort()
    .filter((file) => !only || file.startsWith(only));

  if (files.length === 0) {
    console.error(`[migrate] No migrations matched${only ? ` --only=${only}` : ""}.`);
    return 1;
  }

  const isLocal = /localhost|127\.0\.0\.1/.test(databaseUrl);
  const client = new Client({
    connectionString: databaseUrl,
    ssl: isLocal ? undefined : { rejectUnauthorized: false },
    connectionTimeoutMillis: 15_000,
  });

  await client.connect();
  await client.query(
    "CREATE TABLE IF NOT EXISTS public.schema_migrations (" +
      "filename text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())"
  );
  await client.query("ALTER TABLE public.schema_migrations ENABLE ROW LEVEL SECURITY");
  const { rows: appliedRows } = await client.query<{ filename: string }>(
    "SELECT filename FROM public.schema_migrations"
  );
  const applied = new Set(appliedRows.map((row) => row.filename));
  console.log(`[migrate] Connected. Applying ${files.length} migration(s).`);

  try {
    for (const file of files) {
      if (applied.has(file)) {
        console.log(`[migrate] ${file} ... SKIPPED (already applied)`);
        continue;
      }
      const sql = fs.readFileSync(path.join(migrationsDir, file), "utf8");
      process.stdout.write(`[migrate] ${file} ... `);
      try {
        await client.query("BEGIN");
        await client.query(sql);
        await client.query("INSERT INTO public.schema_migrations (filename) VALUES ($1)", [file]);
        await client.query("COMMIT");
        applied.add(file);
        console.log("OK");
      } catch (error: any) {
        await client.query("ROLLBACK").catch(() => undefined);
        console.error(`FAILED\n[migrate] ${file}: ${error?.message || error}`);
        return 1;
      }
    }

    try {
      const { rows } = await client.query<RlsIssue>("SELECT * FROM public.verify_rls_hardening()");
      if (rows.length === 0) {
        console.log("[migrate] RLS gate: PASS");
      } else {
        console.error(`[migrate] RLS gate: FAILED (${rows.length} issue(s))`);
        for (const issue of rows) {
          console.error(`  - ${issue.table_name}: ${issue.issue} (${issue.details})`);
        }
        return 1;
      }
    } catch (error: any) {
      console.warn(`[migrate] RLS gate could not run: ${error?.message || error}`);
      return 1;
    }

    return 0;
  } finally {
    await client.end().catch(() => undefined);
  }
}

main()
  .then((code) => {
    process.exitCode = code;
  })
  .catch((error) => {
    console.error("[migrate] Unexpected failure:", error);
    process.exitCode = 1;
  });
