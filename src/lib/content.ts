import { getCollection, type CollectionEntry } from 'astro:content';

export type Service = CollectionEntry<'services'>['data'];
export type Project = CollectionEntry<'projects'>['data'];
export type BlogPost = CollectionEntry<'blog'>['data'];

/** Services in their CMS `order`. */
export async function getServices(): Promise<Service[]> {
  const items = (await getCollection('services')).map((e) => e.data);
  return items.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
}

/** Projects in their CMS `order`. */
export async function getProjects(): Promise<Project[]> {
  const items = (await getCollection('projects')).map((e) => e.data);
  return items.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
}

/** Blog posts, newest first (order returned by Strapi: date desc, then createdAt desc). */
export async function getBlogPosts(): Promise<BlogPost[]> {
  const items = (await getCollection('blog')).map((e) => e.data);
  // Stable sort keeps Strapi's createdAt tie-breaking for posts sharing the same date.
  return items.sort((a, b) => (b.date?.getTime() ?? 0) - (a.date?.getTime() ?? 0));
}

export const serviceUrl = (slug: string) => `/service/${slug}`;
export const projectUrl = (slug: string) => `/projects/${slug}`;
export const blogUrl = (slug: string) => `/blog/${slug}`;

/** "21 Jun 2025", matching the template's date format. */
export function formatDate(date: Date | null | undefined): string {
  if (!date) return '';
  return new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(date);
}

/** URL of the first entry of a collection (used by the "Cms" links in the navigation). */
export async function firstEntryUrl(collection: 'services' | 'projects' | 'blog'): Promise<string> {
  if (collection === 'services') {
    const [first] = await getServices();
    return first ? serviceUrl(first.slug) : '/';
  }
  if (collection === 'projects') {
    const [first] = await getProjects();
    return first ? projectUrl(first.slug) : '/projects';
  }
  const [first] = await getBlogPosts();
  return first ? blogUrl(first.slug) : '/blog';
}

/** Clean pathname of the current page ("/about-us"), also when built with build.format "file". */
export function cleanPath(url: URL): string {
  return url.pathname.replace(/(\/index)?\.html$/, '').replace(/\/+$/, '') || '/';
}
