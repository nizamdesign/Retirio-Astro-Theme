# Retirio CMS (Strapi 5)

Content backend for the Retirio Astro theme: **Service**, **Project** and **Blog** collection types.

## Setup

```bash
npm install
cp .env.example .env
```

Fill in the secrets in `.env` (`APP_KEYS`, `API_TOKEN_SALT`, `ADMIN_JWT_SECRET`, `TRANSFER_TOKEN_SALT`, `JWT_SECRET`, `ENCRYPTION_KEY`), for example with `openssl rand -base64 32`. Add `ADMIN_EMAIL` and `ADMIN_PASSWORD` for the account you create in the next step; the setup scripts use them.

```bash
npm run develop          # http://localhost:1337/admin, create the admin account
npm run setup:tokens     # admin token for MCP clients + read-only API token for the theme (writes ../.env)
npm run seed             # imports the demo content from data/
```

`npm run seed` can be re-run: media is matched by file name and entries by slug.

## Content types

| Type    | API             | Fields |
| ------- | --------------- | ------ |
| Service | `/api/services` | name, slug (uid), summary, orderLabel, order, image |
| Project | `/api/projects` | name, slug (uid), location, yearCompleted, projectType, order, image, cardImage, gallery (multiple images) |
| Blog    | `/api/blogs`    | title, slug (uid), summary, content (Blocks), readTime, date |

Schemas live in `src/api/*/content-types/*/schema.json`. Draft & Publish is on: the theme only reads published entries.

The theme reads content with a **read-only** API token. The Public role has no permissions.

## MCP server

The [Strapi MCP server](https://docs.strapi.io/cms/features/strapi-mcp-server) is enabled in `config/server.ts` (`mcp.enabled`, or `MCP_ENABLED=false` to turn it off). It listens on `POST /mcp` (Streamable HTTP) and authenticates with an **admin token**.

`npm run setup:tokens` creates an admin token named "MCP content editor", limited to create/read/update/delete/publish on the three content types and to the media library, and stores it in `.env` as `MCP_ADMIN_TOKEN`. Connect an MCP client with:

```json
{
  "mcpServers": {
    "strapi": {
      "type": "http",
      "url": "http://localhost:1337/mcp",
      "headers": { "Authorization": "Bearer <MCP_ADMIN_TOKEN>" }
    }
  }
}
```

The server exposes `list_*`, `get_*`, `create_*`, `update_*`, `delete_*`, `publish_*`, `unpublish_*` and `discard_*_draft` tools for `service`, `project` and `blog`, plus `media_*` tools. `npm run mcp:tools` prints the tools your token can see. The seed script uses these tools for media alt text, entries and publishing; files are uploaded through the Upload API because the MCP server cannot upload files.

## Production

Use PostgreSQL or MySQL instead of SQLite (`config/database.ts`, `DATABASE_*` variables) and a cloud upload provider for media. Build with `npm run build` and start with `npm run start`. Create a production read-only API token and set it as `STRAPI_API_TOKEN` on the theme's host, with `STRAPI_URL` pointing at the server.
