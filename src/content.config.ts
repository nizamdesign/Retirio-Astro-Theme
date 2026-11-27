import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { fetchCollection } from './lib/strapi';

/**
 * Content collections backed by Strapi (see /strapi for the CMS project).
 * Each loader pulls the published entries at build time (and on `astro dev` start).
 * Entry ids are the Strapi slugs, so `getEntry('projects', slug)` works directly.
 */

const image = z
  .object({
    id: z.number(),
    url: z.string(),
    alternativeText: z.string().nullable(),
    width: z.number().nullable(),
    height: z.number().nullable(),
    formats: z
      .record(z.string(), z.object({ url: z.string(), width: z.number(), height: z.number() }))
      .nullable()
      .optional(),
  })
  .nullable()
  .optional();

const withId = <T extends { slug: string }>(items: T[]) => items.map((item) => ({ ...item, id: item.slug }));

const services = defineCollection({
  loader: async () => withId(await fetchCollection<{ slug: string }>('services', 'populate=image&sort[0]=order:asc')),
  schema: z.object({
    documentId: z.string(),
    name: z.string(),
    slug: z.string(),
    summary: z.string().nullable(),
    orderLabel: z.string().nullable(),
    order: z.number().nullable(),
    image,
  }),
});

const projects = defineCollection({
  loader: async () =>
    withId(await fetchCollection<{ slug: string }>('projects', 'populate=*&sort[0]=order:asc&sort[1]=createdAt:desc')),
  schema: z.object({
    documentId: z.string(),
    name: z.string(),
    slug: z.string(),
    location: z.string().nullable(),
    yearCompleted: z.string().nullable(),
    projectType: z.string().nullable(),
    order: z.number().nullable(),
    image,
    cardImage: image,
    gallery: z.array(image.unwrap().unwrap()).nullable().optional(),
  }),
});

// Strapi "Blocks" rich text. Kept permissive: the renderer handles the node types it knows.
type BlockNode = { type: string; [key: string]: unknown };
const blocks = z.array(z.custom<BlockNode>((v) => typeof v === 'object' && v !== null && 'type' in v));

const blog = defineCollection({
  loader: async () =>
    withId(await fetchCollection<{ slug: string }>('blogs', 'sort[0]=date:desc&sort[1]=createdAt:desc')),
  schema: z.object({
    documentId: z.string(),
    title: z.string(),
    slug: z.string(),
    summary: z.string().nullable(),
    content: blocks.nullable(),
    readTime: z.string().nullable(),
    date: z.coerce.date().nullable(),
  }),
});

export const collections = { services, projects, blog };
