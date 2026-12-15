import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const designsDir = path.resolve(__dirname, "../stitch-designs");
const files = fs.readdirSync(designsDir).filter((f) => f.endsWith(".html"));

const replacements = [
  { bad: "â€¢", good: "•" },
  { bad: "â€“", good: "–" },
  { bad: "â€”", good: "—" },
  { bad: "360Â°", good: "360°" },
  { bad: "Ã—", good: "×" },
  { bad: "Â©", good: "©" },
  { bad: "Â·", good: "·" },
  { bad: "â‚¹", good: "₹" },
  { bad: "âŒ˜K", good: "⌘K" },
  { bad: "âœ“", good: "✓" },
  { bad: "â†’", good: "→" },
  { bad: "â€™", good: "’" },
  { bad: "â€˜", good: "‘" },
  { bad: "â€œ", good: "“" },
  { bad: "â€", good: "”" },
  { bad: "Â", good: "" },
];

for (const file of files) {
  const filePath = path.join(designsDir, file);
  let content = fs.readFileSync(filePath, "utf-8");
  let modified = false;

  for (const { bad, good } of replacements) {
    if (content.includes(bad)) {
      content = content.split(bad).join(good);
      modified = true;
    }
  }

  if (modified) {
    fs.writeFileSync(filePath, content, "utf-8");
    console.log(`✓ Cleaned encoding artifacts in: ${file}`);
  } else {
    console.log(`- Clean: ${file}`);
  }
}
