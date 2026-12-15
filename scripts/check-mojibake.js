import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dir = path.resolve(__dirname, "../stitch-designs");
const files = fs.readdirSync(dir).filter((f) => f.endsWith(".html"));

const suspicious = [/â/g, /Ã/g, /Â/g, /ï¿½/g];

for (const file of files) {
  const content = fs.readFileSync(path.join(dir, file), "utf-8");
  const found = [];
  for (const regex of suspicious) {
    const match = content.match(regex);
    if (match) {
      found.push(`${regex.source} (${match.length} times)`);
    }
  }
  if (found.length > 0) {
    console.log(`⚠️  ${file}: found ${found.join(", ")}`);
  } else {
    console.log(`✅ ${file}: 100% clean UTF-8 typography`);
  }
}

