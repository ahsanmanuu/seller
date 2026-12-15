import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { PrismaClient } from "@prisma/client";

// Sync SellerHub state to Supabase (additive mirror — primary SQLite/JSON storage unchanged):
//   --db        Prisma (SQLite) rows -> public.sync_* tables (schema: supabase/migrations/011_prisma_sync_schema.sql)
//   --state     data/*.json files   -> public.sync_app_state (key/content jsonb)
//   --files     uploads/**          -> Storage bucket "assets" under uploads/ prefix
//   --published published/** too    -> Storage bucket "assets" under published/ prefix (large; opt-in)
// Requires SUPABASE_URL (or NEXT_PUBLIC_SUPABASE_URL) + SUPABASE_SERVICE_ROLE_KEY in .env.
// Apply the schema first: DATABASE_URL=<supabase pooler url> npm run db:migrate

const args = new Set(process.argv.slice(2));
const modeDb = args.has("--db");
const modeState = args.has("--state");
const modeFiles = args.has("--files");
const modePublished = args.has("--published");
const runAll = !modeDb && !modeState && !modeFiles && !modePublished;

const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
if (!url || !serviceKey) {
  console.error("[sync] Missing SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY in .env");
  process.exit(1);
}
const supabase = createClient(url, serviceKey, { auth: { persistSession: false } });
const snake = (s: string) => s.replace(/([a-z0-9])([A-Z])/g, "$1_$2").replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2").toLowerCase();

async function syncDb() {
  const prisma = new PrismaClient();
  const modelNames = [
    "store", "product", "inventoryItem", "order", "buyerAddress", "orderItem",
    "logisticsMethod", "storeSettings", "blueprintRecord", "publishedDeployment",
    "buyerAccount", "customHtmlComponent", "pincodeDirectory", "storeMediaAsset", "wishlistItem",
  ];
  let total = 0;
  for (const model of modelNames) {
    const delegate: any = (prisma as any)[model];
    if (!delegate) continue;
    const rows: any[] = await delegate.findMany();
    const table = "sync_" + snake(model);
    let done = 0;
    for (let i = 0; i < rows.length; i += 400) {
      const chunk = rows.slice(i, i + 400).map((r) => {
        const out: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(r)) {
          if (v === undefined) continue;
          out[snake(k)] = v instanceof Date ? v.toISOString() : Buffer.isBuffer(v) ? (v as Buffer).toString("base64") : v;
        }
        return out;
      });
      const { error } = await supabase.from(table).upsert(chunk, { onConflict: "id" });
      if (error) throw new Error(`${table}: ${error.message} (apply supabase/migrations/011_prisma_sync_schema.sql first)`);
      done += chunk.length;
    }
    console.log(`[sync:db] ${table}: ${done} row(s)`);
    total += done;
  }
  await prisma.$disconnect();
  return total;
}

async function syncState() {
  const dir = path.resolve(process.cwd(), "data");
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith(".json")) : [];
  let done = 0;
  for (const f of files) {
    const raw = fs.readFileSync(path.join(dir, f), "utf8");
    let content: unknown;
    try { content = JSON.parse(raw); } catch { content = { raw }; }
    const { error } = await (supabase as any).from("sync_app_state").upsert(
      { key: f, content, updated_at: new Date().toISOString() },
      { onConflict: "key" }
    );
    if (error) throw new Error(`sync_app_state/${f}: ${error.message} (apply migration 011 first)`);
    done++;
  }
  console.log(`[sync:state] ${done} file(s) -> sync_app_state`);
  return done;
}

async function syncFiles(rootDir: string, prefix: string) {
  const root = path.resolve(process.cwd(), rootDir);
  if (!fs.existsSync(root)) return 0;
  const files: string[] = [];
  const walk = (d: string) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else files.push(p);
    }
  };
  walk(root);
  let done = 0, failed = 0;
  for (const file of files) {
    const rel = path.relative(root, file).split(path.sep).join("/");
    const dest = `${prefix}/${rel}`;
    const buf = fs.readFileSync(file);
    const { error } = await supabase.storage.from("assets").upload(dest, buf, { upsert: true, contentType: undefined });
    if (error) { failed++; console.error(`[sync:files] FAILED ${dest}: ${error.message}`); }
    else done++;
  }
  console.log(`[sync:files] ${rootDir}: ${done} uploaded, ${failed} failed`);
  return done;
}

async function main() {
  console.log(`[sync] target ${url}`);
  if (runAll || modeDb) await syncDb();
  if (runAll || modeState) await syncState();
  if (runAll || modeFiles) await syncFiles("uploads", "uploads");
  if (modePublished) await syncFiles("published", "published");
  console.log("[sync] done");
}

main().then(() => process.exit(0)).catch((e) => { console.error("[sync]", e?.message || e); process.exit(1); });
