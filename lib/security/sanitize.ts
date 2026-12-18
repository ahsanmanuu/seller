import path from 'path';

/**
 * SellerHub Storefront Engine - Security & Sanitization Suite
 * Protects against XSS, Path Traversal, Arbitrary File Writes, Secret Leakage,
 * and Malicious Uploads across the builder and generator pipelines.
 */

// Safe image extensions and MIME types
export const ALLOWED_IMAGE_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.webp', '.svg', '.gif', '.avif', '.ico'];
export const ALLOWED_IMAGE_MIME_TYPES = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/svg+xml',
  'image/gif',
  'image/avif',
  'image/x-icon',
  'image/vnd.microsoft.icon',
];

// Safe video extensions and MIME types
export const ALLOWED_VIDEO_EXTENSIONS = ['.mp4', '.webm', '.mov'];
export const ALLOWED_VIDEO_MIME_TYPES = ['video/mp4', 'video/webm', 'video/quicktime'];

// Safe document / manifest / import extensions and MIME types
export const ALLOWED_DOCUMENT_EXTENSIONS = ['.pdf', '.csv', '.xlsx', '.xls', '.json', '.txt', '.html', '.zip'];
export const ALLOWED_DOCUMENT_MIME_TYPES = [
  'application/pdf',
  'text/csv',
  'application/csv',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-excel',
  'application/json',
  'text/plain',
  'text/html',
  'application/zip',
  'application/x-zip-compressed',
  'application/octet-stream',
];

export const ALLOWED_MEDIA_EXTENSIONS = [
  ...ALLOWED_IMAGE_EXTENSIONS,
  ...ALLOWED_VIDEO_EXTENSIONS,
  ...ALLOWED_DOCUMENT_EXTENSIONS,
];
export const ALLOWED_MEDIA_MIME_TYPES = [
  ...ALLOWED_IMAGE_MIME_TYPES,
  ...ALLOWED_VIDEO_MIME_TYPES,
  ...ALLOWED_DOCUMENT_MIME_TYPES,
];

export const MAX_UPLOAD_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB for standard images
export const MAX_MEDIA_UPLOAD_SIZE_BYTES = 50 * 1024 * 1024; // 50 MB for media/video

/**
 * Validates and sanitizes a storeId or slug to prevent path traversal.
 * Only allows alphanumeric characters, underscores, and hyphens.
 */
export function sanitizeStoreId(storeId: string): string {
  if (!storeId || typeof storeId !== 'string') {
    throw new Error('Invalid store ID: Store ID must be a non-empty string');
  }

  // Check for path traversal sequences
  if (
    storeId.includes('..') ||
    storeId.includes('/') ||
    storeId.includes('\\') ||
    storeId.includes('\0')
  ) {
    throw new Error(`Path traversal attempt detected in store ID: "${storeId}"`);
  }

  // Strict regex check: only alphanumeric, underscore, hyphen
  const cleaned = storeId.trim();
  if (!/^[a-zA-Z0-9_-]+$/.test(cleaned)) {
    throw new Error(
      `Invalid characters in store ID: "${storeId}". Only alphanumeric characters, dashes, and underscores are permitted.`
    );
  }

  return cleaned;
}

/**
 * Validates that an output directory is strictly within the allowed base directory.
 * Throws an error if any traversal outside baseDir is detected.
 */
export function validatePathSafety(baseDir: string, targetPath: string): string {
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(targetPath);

  const relative = path.relative(resolvedBase, resolvedTarget);

  if (relative.startsWith('..') || path.isAbsolute(relative)) {
    throw new Error(
      `Security Violation: Target path "${targetPath}" resolves outside allowed directory "${baseDir}"`
    );
  }

  return resolvedTarget;
}

/**
 * Sanitizes user-provided or custom HTML to prevent Cross-Site Scripting (XSS).
 * Strips script tags, iframes, objects, embeds, inline event handlers, and javascript: URLs.
 */
export function sanitizeCustomHtml(dirtyHtml: string): string {
  if (!dirtyHtml || typeof dirtyHtml !== 'string') {
    return '';
  }

  let clean = dirtyHtml;

  // 1. Remove script tags and their content
  clean = clean.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '');

  // 2. Remove iframe, object, embed, applet, base, link, meta tags
  clean = clean.replace(/<\/?(iframe|object|embed|applet|base|meta|link)\b[^>]*>/gi, '');

  // 3. Strip all inline event handlers (onerror=, onload=, onclick=, onmouseover=, etc.)
  clean = clean.replace(/\s+on[a-zA-Z]+\s*=\s*(?:'[^']*'|"[^"]*"|[^\s>]+)/gi, '');

  // 4. Strip dangerous pseudo-protocols in href/src attributes (javascript:, data:text/html, vbscript:)
  clean = clean.replace(
    /(href|src|action)\s*=\s*(['"])\s*(?:javascript|vbscript|data\s*:\s*text\/html):.*?\2/gi,
    '$1="#"'
  );
  clean = clean.replace(
    /(href|src|action)\s*=\s*(?:javascript|vbscript|data\s*:\s*text\/html):[^\s>]+/gi,
    '$1="#"'
  );

  return clean;
}

/**
 * Sanitizes user-generated or custom CSS to prevent CSS-based injection or XSS.
 * Removes expression(), behavior, -moz-binding, and javascript: URLs.
 */
export function sanitizeCss(dirtyCss: string): string {
  if (!dirtyCss || typeof dirtyCss !== 'string') {
    return '';
  }

  let clean = dirtyCss;

  // 1. Remove property declarations with expression(...)
  clean = clean.replace(/[-a-zA-Z]+\s*:[^;}]*expression\s*\([^;}]*(?:\([^;}]*\))*[^;}]*\)[^;}]*;?/gi, '');
  clean = clean.replace(/expression\s*\([^;}]*\)/gi, '');

  // 2. Remove property declarations with behavior or -moz-binding
  clean = clean.replace(/behavior\s*:[^;}]*;?/gi, '');
  clean = clean.replace(/-moz-binding\s*:[^;}]*;?/gi, '');

  // 3. Remove property declarations or url() containing javascript:
  clean = clean.replace(/[-a-zA-Z]+\s*:[^;}]*url\s*\([^;}]*javascript:[^;}]*\)[^;}]*;?/gi, '');
  clean = clean.replace(/url\s*\([^;}]*javascript:[^;}]*\)/gi, 'none');

  // 4. Remove @import rules targeting external non-https or javascript URLs
  clean = clean.replace(/@import\s+[^;}]*(?:javascript:|data:)[^;}]*;?/gi, '');

  // 5. Final fallback: strip any remaining javascript: pseudo-protocols
  clean = clean.replace(/javascript\s*:[^;"'()\s]*/gi, '');

  return clean;
}

/**
 * Validates uploaded files (e.g. store logos, product images).
 * Checks size limit, extension whitelist, and MIME type whitelist.
 */
export function validateUploadedFile(file: {
  name: string;
  size: number;
  type: string;
  buffer?: Buffer;
}): { valid: boolean; error?: string } {
  if (!file || !file.name) {
    return { valid: false, error: 'No file provided' };
  }

  // 1. Check size limit
  if (file.size > MAX_UPLOAD_SIZE_BYTES) {
    const sizeMb = (file.size / (1024 * 1024)).toFixed(2);
    return {
      valid: false,
      error: `File size exceeds the 5MB limit (current: ${sizeMb}MB)`,
    };
  }

  // 2. Check file extension
  const ext = path.extname(file.name).toLowerCase();
  if (!ALLOWED_IMAGE_EXTENSIONS.includes(ext)) {
    return {
      valid: false,
      error: `Forbidden file extension "${ext}". Permitted: ${ALLOWED_IMAGE_EXTENSIONS.join(', ')}`,
    };
  }

  // 3. Check MIME type
  if (file.type && !ALLOWED_IMAGE_MIME_TYPES.includes(file.type.toLowerCase())) {
    return {
      valid: false,
      error: `Forbidden MIME type "${file.type}". Permitted: ${ALLOWED_IMAGE_MIME_TYPES.join(', ')}`,
    };
  }

  // 4. SVG Content Security Check: SVG files must not contain active script/XSS payloads
  if (ext === '.svg' && file.buffer) {
    const content = file.buffer.toString('utf-8');
    if (
      /<script\b/i.test(content) ||
      /<\s*foreignObject\b/i.test(content) ||
      /<\s*(?:iframe|object|embed)\b/i.test(content) ||
      /(?:^|[\s<])on[a-z]+\s*=/i.test(content) ||
      /javascript\s*:/i.test(content)
    ) {
      return {
        valid: false,
        error: 'SVG file contains prohibited embedded scripts, foreign objects, or executable handlers',
      };
    }
  }

  return { valid: true };
}

/**
 * Validates any uploaded media file including banners, logos, images, and videos.
 * Supports up to 50MB and media formats (PNG, JPG, WEBP, SVG, MP4, WEBM).
 */
export function validateUploadedMedia(file: {
  name: string;
  size: number;
  type: string;
  buffer?: Buffer;
}): { valid: boolean; error?: string; isVideo?: boolean } {
  if (!file || !file.name) {
    return { valid: false, error: 'No file provided' };
  }

  // 1. Check size limit (50MB)
  if (file.size > MAX_MEDIA_UPLOAD_SIZE_BYTES) {
    const sizeMb = (file.size / (1024 * 1024)).toFixed(2);
    return {
      valid: false,
      error: `File size exceeds the 50MB limit (current: ${sizeMb}MB)`,
    };
  }

  // 2. Check file extension
  const ext = path.extname(file.name).toLowerCase();
  if (!ALLOWED_MEDIA_EXTENSIONS.includes(ext)) {
    return {
      valid: false,
      error: `Forbidden file extension "${ext}". Permitted: ${ALLOWED_MEDIA_EXTENSIONS.join(', ')}`,
    };
  }

  const isVideo = ALLOWED_VIDEO_EXTENSIONS.includes(ext);

  // 3. Check MIME type (if provided)
  if (file.type && !ALLOWED_MEDIA_MIME_TYPES.includes(file.type.toLowerCase())) {
    return {
      valid: false,
      error: `Forbidden MIME type "${file.type}". Permitted: ${ALLOWED_MEDIA_MIME_TYPES.join(', ')}`,
    };
  }

  // 4. SVG Content Security Check: SVG files must not contain active script/XSS payloads
  if (ext === '.svg' && file.buffer) {
    const content = file.buffer.toString('utf-8');
    if (
      /<script\b/i.test(content) ||
      /<\s*foreignObject\b/i.test(content) ||
      /<\s*(?:iframe|object|embed)\b/i.test(content) ||
      /(?:^|[\s<])on[a-z]+\s*=/i.test(content) ||
      /javascript\s*:/i.test(content)
    ) {
      return {
        valid: false,
        error: 'SVG file contains prohibited embedded scripts, foreign objects, or executable handlers',
      };
    }
  }

  return { valid: true, isVideo };
}

/**
 * Recursively scrubs secret keys from an object before writing snapshots or serializing for client.
 * Removes any key matching API_KEY, SECRET, TOKEN, PASSWORD, DATABASE_URL, etc.
 */
export function stripSensitiveSecrets<T = any>(obj: T): T {
  if (obj === null || obj === undefined || typeof obj !== 'object') {
    return obj;
  }

  if (Array.isArray(obj)) {
    return obj.map((item) => stripSensitiveSecrets(item)) as unknown as T;
  }

  const sensitivePattern = /(api_?key|secret|token|password|auth|credential|database_url|service_role)/i;
  const result: Record<string, any> = {};

  for (const [key, value] of Object.entries(obj)) {
    if (sensitivePattern.test(key)) {
      continue; // exclude sensitive key completely
    }

    if (typeof value === 'object' && value !== null) {
      result[key] = stripSensitiveSecrets(value);
    } else {
      result[key] = value;
    }
  }

  return result as T;
}

/**
 * Strips internal builder-only attributes like `data-component-id` from generated HTML markup.
 * Retains essential client runtime hooks (data-add-to-cart, data-category, data-id, etc.).
 */
export function cleanBuilderAttributes(html: string): string {
  if (!html || typeof html !== 'string') return '';

  return html
    .replace(/\s+data-component-id="[^"]*"/gi, '')
    .replace(/\s+data-component-type="[^"]*"/gi, '')
    .replace(/\s+data-page-id="[^"]*"/gi, '');
}
