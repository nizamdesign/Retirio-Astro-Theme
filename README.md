# Retirio: Astro theme

Retirio is an interior design theme for Astro, for interior designers, architecture studios, home décor businesses and furniture brands. Services, projects and blog articles are managed in [Strapi](https://strapi.io); the Strapi project ships in [`strapi/`](strapi/README.md).

## Requirements

- Node.js 22 or later (Strapi 5 supports Node 22–26)
- npm

## Getting started

```bash
npm install
npm run dev          # http://localhost:4321
```

With no `.env`, the site builds from the bundled demo snapshot of the CMS (`src/data/demo-content.json`, images in `public/cms`), so it runs without a Strapi server.

To work against Strapi:

```bash
cd strapi
npm install
cp .env.example .env          # then fill in the secrets (see strapi/README.md)
npm run develop               # http://localhost:1337/admin, create your admin account
npm run setup:tokens          # creates the read-only API token and writes ../.env
npm run seed                  # imports the demo services, projects and blog posts
```

Then restart `npm run dev` in the theme folder.

## Environment variables

Copy `.env.example` to `.env`.

| Variable           | Purpose                                                                                     |
| ------------------ | ------------------------------------------------------------------------------------------- |
| `SITE_URL`         | Public URL of the site. Used for canonical URLs, Open Graph images and the sitemap.         |
| `STRAPI_URL`       | Strapi base URL, e.g. `http://localhost:1337`. Leave unset to build from the demo snapshot. |
| `STRAPI_API_TOKEN` | Read-only Content API token. Used at build time only, never sent to the browser.            |

## Pages

| Route                     | Source                              | Content                          |
| ------------------------- | ----------------------------------- | -------------------------------- |
| `/`                       | `src/pages/index.astro`             | Services and projects from Strapi |
| `/about-us`               | `src/pages/about-us.astro`          | Latest 3 blog posts from Strapi  |
| `/projects`               | `src/pages/projects.astro`          | All projects from Strapi         |
| `/projects/[slug]`        | `src/pages/projects/[slug].astro`   | Project detail                   |
| `/service/[slug]`         | `src/pages/service/[slug].astro`    | Service detail                   |
| `/blog`                   | `src/pages/blog.astro`              | All blog posts from Strapi       |
| `/blog/[slug]`            | `src/pages/blog/[slug].astro`       | Blog post (Strapi Blocks content) |
| `/contact`                | `src/pages/contact.astro`           | Contact form                     |
| `/utility/style-guide`, `/utility/licenses`, `/utility/changelog` | `src/pages/utility/` | Utility pages |
| `/401`, `/404`            | `src/pages/401.astro`, `404.astro`  | Utility pages                    |

## Project structure

```
├── public/
│   ├── css/            framework.css, normalize.css, retirio.css (the theme's styles)
│   ├── js/             interactions.js (animations, menu, slider), jQuery
│   ├── fonts/  images/  videos/
│   └── cms/            demo snapshot media
├── scripts/
│   └── export-cms-snapshot.mjs
├── src/
│   ├── components/
│   │   ├── cards/      BlogCard, ProjectCard, ServiceCard
│   │   ├── common/     StrapiImage, BlocksRenderer
│   │   ├── layout/     Header, Footer
│   │   ├── sections/   page sections, one folder per page
│   │   └── seo/        SeoMeta
│   ├── config/         config.json (site, SEO, contact, footer, social), menu.json (navigation)
│   ├── data/           demo-content.json (CMS snapshot)
│   ├── layouts/        BaseLayout.astro
│   ├── lib/            strapi.ts (REST client), content.ts (collection helpers)
│   ├── pages/
│   └── content.config.ts   Strapi-backed content collections
└── strapi/             Strapi 5 CMS project
```

## Content from Strapi

`src/content.config.ts` defines three content collections (`services`, `projects`, `blog`) whose loaders read the Strapi REST API at build time. Entry ids are the Strapi slugs.

| Strapi collection | Fields                                                                                                     | Used on                         |
| ----------------- | ---------------------------------------------------------------------------------------------------------- | ------------------------------- |
| Service           | name, slug, summary, orderLabel (e.g. `01/`), order, image                                                 | Home services grid, `/service/[slug]` |
| Project           | name, slug, location, yearCompleted, projectType, order, image (detail hero), cardImage (cards), gallery (4 images) | Home, `/projects`, `/projects/[slug]` |
| Blog              | title, slug, summary, content (Blocks rich text), readTime, date                                           | About, `/blog`, `/blog/[slug]`  |

- Services and projects are listed by `order`; blog posts by `date`, newest first.
- The "Our service" intro card is part of the theme and always sits in the second cell of the services grid.
- Images use the responsive formats Strapi generates on upload (`srcset`).
- The "Cms" links in the Pages menu point at the first entry of each collection.

The site is static: publish changes in Strapi, then rebuild. To rebuild automatically, add a Strapi webhook (Settings → Webhooks) that calls your host's deploy hook.

To refresh the bundled demo snapshot from your Strapi content: `npm run cms:snapshot`.

## Deploying

`npm run build` outputs a static site to `dist/`. `vercel.json` serves extensionless URLs (`/about-us`). On any host, set `SITE_URL`, and either set `STRAPI_URL` and `STRAPI_API_TOKEN` to a Strapi server the build can reach, or leave them unset to deploy the demo snapshot.

## Animations and interactions

Scroll and hover animations, the mobile menu, the Pages dropdown, the testimonial slider and the background videos are driven by `public/js/interactions.js`. Each page passes its page id to `BaseLayout` (`wfPage`), which the script uses to find that page's animations. Keep the `data-w-id` attributes and inline `style` start states in the markup: they are the animation targets.

## Forms

Set `contact.form_action` in `src/config/config.json` to your form endpoint (Formspree, Basin, your own API…). The form posts `name`, `email`, `phone` and `message`, then shows the success or error message. With no endpoint, submissions show the error message.

## Customising

- Site name, SEO defaults, contact email, footer text and social links: `src/config/config.json`
- Navigation and footer links: `src/config/menu.json`
- Colours, typography and spacing: `public/css/retirio.css`
- The 401 page is a design page: static hosting has no password check, so protect routes at the host level.
