/**
 * Minimal Strapi 5 REST client used at build time (and by `astro dev`).
 *
 * Configuration (see `.env.example`):
 *   STRAPI_URL        Base URL of the Strapi server, e.g. http://localhost:1337.
 *                     Leave unset to build from the demo snapshot exported from Strapi
 *                     (src/data/demo-content.json, media in public/cms; `npm run cms:snapshot`).
 *   STRAPI_API_TOKEN  Read-only Content API token (server-side only, never sent to the browser).
 */
import demoContent from '../data/demo-content.json';

export interface StrapiImageFormat {
  url: string;
  width: number;
  height: number;
}

export interface StrapiImage {
  id: number;
  documentId?: string;
  url: string;
  alternativeText: string | null;
  width: number | null;
  height: number | null;
  formats?: Record<string, StrapiImageFormat> | null;
}

interface StrapiListResponse<T> {
  data: T[];
  meta: { pagination?: { page: number; pageCount: number } };
}

function env(name: string): string | undefined {
  const fromVite = (import.meta.env as Record<string, string | undefined>)[name];
  return fromVite ?? process.env[name];
}

/** Strapi base URL, or `undefined` when building from the demo snapshot. */
export function strapiUrl(): string | undefined {
  return env('STRAPI_URL')?.replace(/\/+$/, '') || undefined;
}

/**
 * Absolute media URL. Strapi's local uploads are relative (`/uploads/...`), cloud providers
 * return absolute URLs, and snapshot media (`/cms/...`) is served by the site itself.
 */
export function mediaUrl(url: string | null | undefined): string | undefined {
  if (!url) return undefined;
  if (/^https?:\/\//.test(url) || url.startsWith('/cms/')) return url;
  const base = strapiUrl();
  return base ? `${base}${url}` : url;
}

/** `srcset` built from the responsive formats Strapi generates on upload, plus the original. */
export function mediaSrcset(image: StrapiImage | null | undefined): string | undefined {
  if (!image) return undefined;
  const candidates = Object.values(image.formats ?? {})
    .filter((f) => f?.url && f.width && f.width > 300)
    .map((f) => ({ url: f.url, width: f.width }));
  if (image.width) candidates.push({ url: image.url, width: image.width });
  const unique = [...new Map(candidates.map((c) => [c.width, c])).values()].sort((a, b) => a.width - b.width);
  return unique.length > 1 ? unique.map((c) => `${mediaUrl(c.url)} ${c.width}w`).join(', ') : undefined;
}

/**
 * Fetches every entry of a collection type, following pagination.
 * `query` is appended verbatim (Strapi's bracket syntax, e.g. `populate=*&sort[0]=order:asc`).
 */
export async function fetchCollection<T>(pluralApiId: string, query = ''): Promise<T[]> {
  const base = strapiUrl();
  if (!base) {
    const items = (demoContent as Record<string, unknown[]>)[pluralApiId];
    if (!items) throw new Error(`[strapi] No demo snapshot for "${pluralApiId}". Run \`npm run cms:snapshot\`.`);
    return items as T[];
  }
  const token = env('STRAPI_API_TOKEN');
  const items: T[] = [];
  let page = 1;
  let pageCount = 1;

  do {
    const separator = query ? '&' : '';
    const endpoint = `${base}/api/${pluralApiId}?${query}${separator}pagination[page]=${page}&pagination[pageSize]=100`;
    let res: Response;
    try {
      res = await fetch(endpoint, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
    } catch (error) {
      throw new Error(`[strapi] Could not reach ${base}. Is Strapi running? (${(error as Error).message})`);
    }
    if (!res.ok) {
      const hint = res.status === 401 || res.status === 403 ? ' Check STRAPI_API_TOKEN.' : '';
      throw new Error(`[strapi] GET /api/${pluralApiId} failed with ${res.status} ${res.statusText}.${hint}`);
    }
    const json = (await res.json()) as StrapiListResponse<T>;
    items.push(...json.data);
    pageCount = json.meta.pagination?.pageCount ?? 1;
    page += 1;
  } while (page <= pageCount);

  return items;
}
