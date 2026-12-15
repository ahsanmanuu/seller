/**
 * Central input sanitization helpers.
 *
 * Stored data must never rely on the frontend to escape markup. These helpers
 * strip executable markup from user controlled fields while preserving the
 * small HTML subset used by the store builder and product descriptions.
 */

const ALLOWED_TAGS = new Set([
  "p",
  "br",
  "strong",
  "b",
  "em",
  "i",
  "u",
  "s",
  "ul",
  "ol",
  "li",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "a",
  "blockquote",
  "code",
  "pre",
  "span",
  "div",
  "img",
  "figure",
  "figcaption",
  "table",
  "thead",
  "tbody",
  "tr",
  "th",
  "td",
  "hr",
]);

const VOID_TAGS = new Set(["br", "hr", "img"]);

const ALLOWED_ATTRS = new Set([
  "href",
  "title",
  "target",
  "rel",
  "src",
  "alt",
  "width",
  "height",
  "class",
  "loading",
  "decoding",
]);

const DANGEROUS_BLOCK_TAGS = [
  "script",
  "style",
  "iframe",
  "object",
  "embed",
  "applet",
  "template",
  "noscript",
  "svg",
  "math",
  "form",
  "input",
  "button",
  "textarea",
  "select",
  "option",
  "link",
  "meta",
  "base",
  "video",
  "audio",
  "source",
  "track",
  "canvas",
];

const URL_ATTRS = new Set(["href", "src"]);

const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

export function escapeHtml(value: string): string {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function escapeHtmlPreservingEntities(value: string): string {
  return String(value)
    .replace(/&(?!#\d+;|#x[\da-f]+;|[a-z][a-z0-9]+;)/gi, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function stripUnsafeScheme(value: string): string {
  return value.replace(/[\u0000-\u001F\u007F\s]+/g, "").toLowerCase();
}

export function sanitizeUrl(value: unknown): string {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  if (!trimmed) return "";
  const compact = stripUnsafeScheme(trimmed);
  if (compact.startsWith("javascript:") || compact.startsWith("vbscript:")) return "";
  if (compact.startsWith("data:")) {
    return /^data:image\/(?:png|jpe?g|gif|webp|avif);base64,[a-z0-9+/=\s]+$/i.test(trimmed)
      ? trimmed
      : "";
  }
  if (compact.startsWith("http:") || compact.startsWith("https:") || compact.startsWith("mailto:") || compact.startsWith("tel:")) {
    return trimmed;
  }
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return trimmed;
  if (/^[a-z0-9][a-z0-9./?=_%:+#-]*$/i.test(trimmed) && !/^[a-z][a-z0-9+.-]*:/i.test(trimmed)) {
    return trimmed;
  }
  return "";
}

export function sanitizeText(value: unknown, maxLength = 20_000): string {
  if (value === undefined || value === null) return "";
  let text = String(value).replace(CONTROL_CHARS, "");
  text = text.replace(/<[^>]*>/g, " ");
  text = text.replace(/<\s*\/?\s*[a-z][^>]*$/gi, " ");
  text = text.replace(/<|>/g, (char) => (char === "<" ? "&lt;" : "&gt;"));
  text = text.replace(/\s+/g, " ").trim();
  return text.slice(0, maxLength);
}

export function sanitizeMultilineText(value: unknown, maxLength = 100_000): string {
  if (value === undefined || value === null) return "";
  let text = String(value).replace(CONTROL_CHARS, "");
  text = text.replace(/<[^>]*>/g, " ");
  text = text.replace(/<|>/g, (char) => (char === "<" ? "&lt;" : "&gt;"));
  text = text.replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
  return text.slice(0, maxLength);
}

function parseAttributes(rawAttributes: string): string[] {
  const output: string[] = [];
  const attrRegex = /([a-zA-Z][a-zA-Z0-9:-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let match: RegExpExecArray | null;
  while ((match = attrRegex.exec(rawAttributes)) !== null) {
    const name = match[1].toLowerCase();
    if (!ALLOWED_ATTRS.has(name)) continue;
    if (name.startsWith("on")) continue;
    let value = match[2] ?? match[3] ?? match[4] ?? "";

    if (URL_ATTRS.has(name)) {
      value = sanitizeUrl(value);
      if (!value) continue;
    } else {
      value = value.replace(CONTROL_CHARS, "").slice(0, 2_000);
    }

    if (name === "target") {
      value = value === "_blank" ? "_blank" : "_self";
    }
    if (name === "class") {
      value = value.replace(/[^a-zA-Z0-9_\-\s:]/g, "").slice(0, 300);
    }

    output.push(`${name}="${escapeHtml(value)}"`);
    if (name === "target" && value === "_blank") {
      output.push('rel="noopener noreferrer"');
    }
  }
  return output;
}

export function sanitizeHtml(value: unknown, maxLength = 200_000): string {
  if (value === undefined || value === null) return "";
  let html = String(value).replace(CONTROL_CHARS, "").slice(0, maxLength);

  html = html.replace(/<!--[\s\S]*?-->/g, "");
  html = html.replace(/<!DOCTYPE[^>]*>/gi, "");

  for (const tag of DANGEROUS_BLOCK_TAGS) {
    const paired = new RegExp(`<${tag}\\b[^>]*>[\\s\\S]*?<\\/${tag}\\s*>`, "gi");
    html = html.replace(paired, "");
    const unpaired = new RegExp(`<\\/?${tag}\\b[^>]*>`, "gi");
    html = html.replace(unpaired, "");
  }

  const tokenRegex = /<!--[\s\S]*?-->|<\/?([a-zA-Z][a-zA-Z0-9-]*)((?:\s+[^<>]*?)?)\/?>|<|>/g;
  let result = "";
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(html)) !== null) {
    result += escapeHtmlPreservingEntities(html.slice(lastIndex, match.index));
    lastIndex = tokenRegex.lastIndex;

    const token = match[0];
    const tagName = (match[1] || "").toLowerCase();

    if (token === "<") {
      result += "&lt;";
      continue;
    }
    if (token === ">") {
      result += "&gt;";
      continue;
    }
    if (!tagName || !ALLOWED_TAGS.has(tagName)) {
      continue;
    }

    if (token.startsWith("</")) {
      if (!VOID_TAGS.has(tagName)) result += `</${tagName}>`;
      continue;
    }

    const attrs = parseAttributes(match[2] || "");
    const attrString = attrs.length ? ` ${attrs.join(" ")}` : "";
    result += VOID_TAGS.has(tagName) ? `<${tagName}${attrString} />` : `<${tagName}${attrString}>`;
  }

  result += escapeHtmlPreservingEntities(html.slice(lastIndex));
  return result.slice(0, maxLength);
}

export function sanitizeEmail(value: unknown): string {
  if (typeof value !== "string") return "";
  const email = value.trim().toLowerCase();
  if (!/^[^\s@<>()"',;:]+@[^\s@<>()"',;:]+\.[a-zA-Z]{2,}$/.test(email)) return "";
  return email.slice(0, 254);
}

export function sanitizePhone(value: unknown): string {
  if (typeof value !== "string" && typeof value !== "number") return "";
  const raw = String(value).trim();
  const digits = raw.replace(/[^\d+]/g, "");
  if (digits.startsWith("+")) {
    return digits.length >= 8 && digits.length <= 16 ? digits : "";
  }
  return digits.length >= 7 && digits.length <= 15 ? digits : "";
}

export function sanitizeIdentifier(value: unknown, maxLength = 120): string {
  if (value === undefined || value === null) return "";
  return String(value)
    .replace(/[^a-zA-Z0-9_.:-]/g, "")
    .slice(0, maxLength);
}

export function sanitizePathSegment(value: unknown): string {
  if (value === undefined || value === null) return "";
  const segment = String(value).trim();
  if (!segment || segment === "." || segment === "..") return "";
  if (segment.includes("..") || segment.includes("/") || segment.includes("\\") || segment.includes("\0")) {
    return "";
  }
  return segment.replace(/[^a-zA-Z0-9_.-]/g, "").slice(0, 200);
}

const RICH_TEXT_KEYS = new Set([
  "html",
  "body",
  "content",
  "richText",
  "richtext",
  "descriptionHtml",
  "description_html",
  "template",
  "customCode",
]);

const URL_KEYS = new Set([
  "url",
  "href",
  "src",
  "link",
  "image",
  "imageUrl",
  "image_url",
  "videoUrl",
  "video_url",
  "ctaUrl",
  "cta_url",
  "redirectUrl",
  "redirect_url",
]);

const MULTILINE_KEYS = new Set(["message", "messageBody", "query", "notes", "address", "addressLine1", "addressLine2"]);

export function sanitizeDeep<T = unknown>(value: T, depth = 0, seen = new WeakSet<object>()): T {
  if (depth > 40) return value;
  if (typeof value === "string") return sanitizeText(value) as unknown as T;
  if (!value || typeof value !== "object") return value;
  if (seen.has(value as object)) return value;
  seen.add(value as object);

  if (Array.isArray(value)) {
    const arr = value.slice(0, 5_000).map((entry) => sanitizeDeep(entry, depth + 1, seen));
    return arr as unknown as T;
  }

  const output: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    const lower = key.toLowerCase();
    if (lower.startsWith("on") && typeof entry === "string") continue;
    if (lower === "__proto__" || lower === "constructor" || lower === "prototype") continue;

    if (typeof entry === "string") {
      if (RICH_TEXT_KEYS.has(key)) {
        output[key] = sanitizeHtml(entry);
      } else if (URL_KEYS.has(key)) {
        output[key] = sanitizeUrl(entry);
      } else if (MULTILINE_KEYS.has(key)) {
        output[key] = sanitizeMultilineText(entry);
      } else {
        output[key] = sanitizeText(entry);
      }
    } else {
      output[key] = sanitizeDeep(entry, depth + 1, seen);
    }
  }
  return output as T;
}

export function sanitizeSiteDocument<T = unknown>(value: T): T {
  return sanitizeDeep(value);
}
