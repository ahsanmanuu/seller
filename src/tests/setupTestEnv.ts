import os from "os";
import path from "path";

process.env.NODE_ENV = "test";
process.env.RATE_LIMIT_ENABLED = process.env.RATE_LIMIT_ENABLED || "false";
process.env.PUBLIC_CACHE_ENABLED = process.env.PUBLIC_CACHE_ENABLED || "false";
process.env.SKIP_PRODUCTION_CONFIG_CHECK = "true";
process.env.EMAIL_PROVIDER = "simulated";
process.env.SUPABASE_URL = "";
process.env.SUPABASE_ANON_KEY = "";
process.env.SUPABASE_SERVICE_ROLE_KEY = "";

if (!process.env.SELLERHUB_DATA_DIR) {
  process.env.SELLERHUB_DATA_DIR = path.join(os.tmpdir(), `sellerhub-test-${process.pid}-${Date.now()}`);
}
