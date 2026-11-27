// @ts-check
import { defineConfig } from 'astro/config';
import { loadEnv } from 'vite';
import sitemap from '@astrojs/sitemap';

const { SITE_URL } = loadEnv(process.env.NODE_ENV ?? 'production', process.cwd(), '');

// https://astro.build/config
export default defineConfig({
  // Used for canonical URLs, absolute Open Graph image URLs and the sitemap.
  site: SITE_URL || 'https://retirio.example.com',
  output: 'static',
  trailingSlash: 'never',
  // Keep the original markup whitespace (the template relies on inline spacing).
  compressHTML: false,
  build: {
    // Keeps /about-us rather than /about-us/, matching the template's links.
    format: 'file',
    // The theme's stylesheets are order-sensitive: keep them as one external file.
    inlineStylesheets: 'never',
  },
  integrations: [
    sitemap({
      // Demo/utility pages are not content.
      filter: (page) => !/\/(401|404|utility\/)/.test(page),
      // Pages are served without the .html extension (see vercel.json cleanUrls).
      serialize: (item) => ({ ...item, url: item.url.replace(/\.html$/, '') }),
    }),
  ],
  vite: {
    server: {
      // The bundled Strapi project lives in ./strapi; don't watch it from the frontend dev server.
      watch: { ignored: ['**/strapi/**'] },
    },
  },
});
