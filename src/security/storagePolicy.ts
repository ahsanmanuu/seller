import path from "path";
import express from "express";
import type { NextFunction, Request, Response } from "express";
import { config } from "../config/env.js";
import { sanitizePathSegment } from "./sanitize.js";

export const PUBLIC_UPLOAD_DIRS = new Set(["products", "store-assets", "themes", "media", "avatars", "banners"]);

export const SENSITIVE_UPLOAD_DIRS = new Set([
  "slips",
  "invoices",
  "documents",
  "exports",
  "kyc",
  "private",
  "backups",
  "compliance",
  "offline",
]);

const BLOCKED_PUBLIC_EXTENSIONS = new Set([
  ".pdf",
  ".zip",
  ".csv",
  ".json",
  ".sql",
  ".env",
  ".pem",
  ".key",
  ".crt",
  ".p12",
  ".pfx",
  ".doc",
  ".docx",
  ".xls",
  ".xlsx",
  ".html",
  ".htm",
  ".svg",
  ".js",
  ".mjs",
  ".cjs",
  ".map",
  ".bak",
]);

const MIME_EXTENSIONS: Record<string, string[]> = {
  "image/jpeg": [".jpg", ".jpeg"],
  "image/png": [".png"],
  "image/webp": [".webp"],
  "image/avif": [".avif"],
  "image/gif": [".gif"],
  "video/mp4": [".mp4"],
  "video/webm": [".webm"],
  "application/zip": [".zip"],
  "application/pdf": [".pdf"],
};

const EXT_MIME: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".gif": "image/gif",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".zip": "application/zip",
  ".pdf": "application/pdf",
};

export interface UploadValidationResult {
  ok: boolean;
  error?: string;
  relativePath?: string;
  safeName?: string;
  extension?: string;
  mimeType?: string;
  size?: number;
}

export function resolveWithin(root: string, relativePath: string): string | null {
  const resolvedRoot = path.resolve(root);
  const resolved = path.resolve(resolvedRoot, relativePath);
  if (resolved !== resolvedRoot && !resolved.startsWith(resolvedRoot + path.sep)) return null;
  return resolved;
}

export function isPubliclySafeUploadPath(relativePath: string): boolean {
  if (!relativePath || relativePath.includes("\0") || relativePath.includes("\\")) return false;
  if (relativePath.startsWith("/") || relativePath.startsWith(".")) return false;

  const normalized = path.posix.normalize(relativePath);
  if (normalized.startsWith("..") || normalized.includes("/../")) return false;

  const segments = normalized.split("/").filter(Boolean);
  if (segments.some((segment) => segment.startsWith(".") || segment === "")) return false;

  const normalizedSegments = segments.map((segment) => segment.toLowerCase());
  if (normalizedSegments.some((segment) => SENSITIVE_UPLOAD_DIRS.has(segment))) return false;

  const ext = path.posix.extname(normalized).toLowerCase();
  if (BLOCKED_PUBLIC_EXTENSIONS.has(ext)) return false;

  return true;
}

export function validateUploadInput(input: {
  filename: unknown;
  mimeType: unknown;
  size: unknown;
  storeId: unknown;
  assetType?: unknown;
  buffer?: Buffer;
}): UploadValidationResult {
  const storeId = sanitizePathSegment(input.storeId);
  if (!storeId) return { ok: false, error: "A valid storeId is required for uploads" };

  const rawName = String(input.filename || "").trim();
  const ext = path.extname(rawName).toLowerCase();
  if (!ext || !EXT_MIME[ext]) {
    return { ok: false, error: "Unsupported file extension. Allowed: jpg, jpeg, png, webp, avif, gif, mp4, webm, zip, pdf" };
  }

  const declaredMime = String(input.mimeType || EXT_MIME[ext]).toLowerCase().split(";")[0].trim();
  if (declaredMime === "image/svg+xml" || ext === ".svg") {
    return { ok: false, error: "SVG uploads are not accepted because they can contain executable content" };
  }

  const allowedMimes = config.security.uploads.allowedMimeTypes;
  if (!allowedMimes.includes(declaredMime) && !allowedMimes.includes(EXT_MIME[ext])) {
    return { ok: false, error: `MIME type ${declaredMime} is not allowed` };
  }

  const expectedExtensions = MIME_EXTENSIONS[declaredMime];
  if (expectedExtensions && !expectedExtensions.includes(ext)) {
    return { ok: false, error: `File extension ${ext} does not match declared MIME type ${declaredMime}` };
  }

  const size = Number(input.size || input.buffer?.length || 0);
  if (!Number.isFinite(size) || size <= 0) return { ok: false, error: "Uploaded file is empty" };
  if (size > config.security.uploads.maxBytes) {
    return {
      ok: false,
      error: `Uploaded file exceeds the ${Math.round(config.security.uploads.maxBytes / 1024 / 1024)}MB limit`,
    };
  }

  if (input.buffer) {
    const magicError = verifyMagicBytes(input.buffer, ext);
    if (magicError) return { ok: false, error: magicError, size };
  }

  const assetType = sanitizePathSegment(input.assetType || "products") || "products";
  const baseName = path
    .basename(rawName, ext)
    .replace(/[^a-zA-Z0-9_-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80) || "asset";
  const safeName = `${baseName}-${Date.now()}${ext}`;
  const relativePath = path.posix.join(storeId, assetType, safeName);

  return { ok: true, relativePath, safeName, extension: ext, mimeType: EXT_MIME[ext], size };
}

function verifyMagicBytes(buffer: Buffer, ext: string): string | null {
  if (buffer.length < 4) return "Uploaded file is too small to be valid";
  const hex = buffer.subarray(0, 12).toString("hex");
  const ascii = buffer.subarray(0, 512).toString("ascii");

  switch (ext) {
    case ".jpg":
    case ".jpeg":
      return hex.startsWith("ffd8ff") ? null : "File does not appear to be a valid JPEG image";
    case ".png":
      return hex.startsWith("89504e47") ? null : "File does not appear to be a valid PNG image";
    case ".gif":
      return ascii.startsWith("GIF8") ? null : "File does not appear to be a valid GIF image";
    case ".webp":
      return ascii.startsWith("RIFF") && ascii.slice(8, 12) === "WEBP" ? null : "File does not appear to be a valid WebP image";
    case ".avif":
      return ascii.slice(4, 12).includes("ftyp") ? null : "File does not appear to be a valid AVIF image";
    case ".mp4":
      return ascii.slice(4, 8) === "ftyp" ? null : "File does not appear to be a valid MP4 video";
    case ".webm":
      return hex.startsWith("1a45dfa3") ? null : "File does not appear to be a valid WebM video";
    case ".pdf":
      return ascii.startsWith("%PDF") ? null : "File does not appear to be a valid PDF";
    case ".zip":
      return hex.startsWith("504b0304") || hex.startsWith("504b0506") ? null : "File does not appear to be a valid ZIP archive";
    default:
      return "Unsupported upload type";
  }
}

export function decodeBase64Upload(value: unknown): { buffer: Buffer; mimeType: string } | { error: string } {
  if (typeof value !== "string" || !value.trim()) return { error: "Empty file payload" };
  const dataUrl = /^data:([a-zA-Z0-9.+-]+\/[a-zA-Z0-9.+-]+);base64,(.+)$/s.exec(value.trim());
  const base64 = dataUrl ? dataUrl[2] : value.trim();
  const mimeType = dataUrl ? dataUrl[1].toLowerCase() : "";
  if (!/^[a-zA-Z0-9+/=\s]+$/.test(base64)) return { error: "Invalid base64 file payload" };

  const approxBytes = Math.ceil((base64.replace(/\s/g, "").length * 3) / 4);
  if (approxBytes > config.security.uploads.maxBytes) {
    return { error: `Uploaded file exceeds the ${Math.round(config.security.uploads.maxBytes / 1024 / 1024)}MB limit` };
  }

  try {
    return { buffer: Buffer.from(base64, "base64"), mimeType };
  } catch {
    return { error: "Invalid base64 file payload" };
  }
}

export function secureUploadsMiddleware(rootDir: string) {
  const staticMiddleware = express.static(rootDir, {
    index: false,
    dotfiles: "deny",
    fallthrough: true,
    setHeaders: (res: Response, filePath: string) => {
      const ext = path.extname(filePath).toLowerCase();
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Content-Security-Policy", "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; sandbox");
      res.setHeader("Cache-Control", "public, max-age=3600");
      if (![".jpg", ".jpeg", ".png", ".webp", ".avif", ".gif", ".mp4", ".webm"].includes(ext)) {
        res.setHeader("Content-Disposition", "attachment");
      }
    },
  });

  return function serveUploads(req: Request, res: Response, next: NextFunction): void {
    let decoded: string;
    try {
      decoded = decodeURIComponent(req.path);
    } catch {
      res.status(400).json({ error: "Invalid upload path" });
      return;
    }

    const relativePath = decoded.replace(/^\/+/, "");
    if (!isPubliclySafeUploadPath(relativePath)) {
      res.status(404).json({ error: "File not found" });
      return;
    }

    req.url = `/${relativePath}`;
    staticMiddleware(req, res, next);
  };
}
