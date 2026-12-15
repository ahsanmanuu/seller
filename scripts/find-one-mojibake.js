import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const filePath = path.resolve(__dirname, "../stitch-designs/seller_dashboard.html");
const lines = fs.readFileSync(filePath, "utf-8").split("\n");

lines.forEach((line, idx) => {
  if (line.includes("â")) {
    console.log(`Line ${idx + 1}: ${line.trim()}`);
  }
});

