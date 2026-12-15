import type { Request, Response } from "express";

export interface PaginationParams {
  page: number;
  pageSize: number;
  offset: number;
}

export interface PaginationMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

function positiveInt(value: unknown, fallback: number): number {
  const parsed = parseInt(String(value ?? ""), 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export function parsePagination(req: Request, defaults: { pageSize?: number; maxPageSize?: number } = {}): PaginationParams {
  const maxPageSize = defaults.maxPageSize ?? 200;
  const page = Math.min(positiveInt(req.query.page, 1), 1_000_000);
  const requestedSize = positiveInt(req.query.limit ?? req.query.pageSize ?? req.query.perPage, defaults.pageSize ?? 100);
  const pageSize = Math.min(Math.max(1, requestedSize), maxPageSize);
  return { page, pageSize, offset: (page - 1) * pageSize };
}

export function paginationMeta(total: number, params: PaginationParams): PaginationMeta {
  const totalPages = Math.max(1, Math.ceil(total / params.pageSize));
  return {
    page: params.page,
    pageSize: params.pageSize,
    total,
    totalPages,
    hasNext: params.page < totalPages,
    hasPrev: params.page > 1,
  };
}

function linkHeader(req: Request, meta: PaginationMeta): string {
  const base = `${req.baseUrl || ""}${req.path}`;
  const build = (page: number) => {
    const params = new URLSearchParams(req.query as Record<string, string>);
    params.set("page", String(page));
    params.set("limit", String(meta.pageSize));
    return `${base}?${params.toString()}`;
  };
  const links: string[] = [];
  if (meta.hasPrev) links.push(`<${build(meta.page - 1)}>; rel="prev"`);
  if (meta.hasNext) links.push(`<${build(meta.page + 1)}>; rel="next"`);
  links.push(`<${build(1)}>; rel="first"`);
  links.push(`<${build(meta.totalPages)}>; rel="last"`);
  return links.join(", ");
}

export function applyPagination<T>(req: Request, res: Response, items: T[], options: { pageSize?: number } = {}): { items: T[]; pagination: PaginationMeta } {
  const params = parsePagination(req, options);
  const total = items.length;
  const pageItems = items.slice(params.offset, params.offset + params.pageSize);
  const meta = paginationMeta(total, params);

  res.setHeader("X-Total-Count", String(total));
  res.setHeader("X-Page", String(meta.page));
  res.setHeader("X-Page-Size", String(meta.pageSize));
  res.setHeader("Link", linkHeader(req, meta));

  return { items: pageItems, pagination: meta };
}
