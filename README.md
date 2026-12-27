# stefanowiryana.com

Stefano Wiryana’s portfolio lives inside an interactive workstation. It carries over the original SW logo and warm orange palette. The artwork and rigged Blender model of Emberwing are documented in [Artwork](docs/artwork.md).

On desktop, select a section or use the arrow keys and Enter. On phones and tablets, tap **Open portfolio** to zoom into the menu. Emberwing sits on the books on desktop and on the device on mobile. Tap or click to wake him, or wait for him to wake on his own. Click again or press and stroke to pet him. **Simple view** on the homepage opens the portfolio without the scene. **Scene view** brings it back, and the browser remembers the preference. The site falls back to Simple view if WebGL 2 is unavailable.

Next.js renders the public content on the server. `/profile`, `/career`, `/projects`, and `/projects/[slug]` can be opened directly. The site serves page metadata, social cards, a sitemap, and a downloadable PDF at `/resume`.

## Local setup

Use Node.js 22.13 or later. The repository includes its Yarn 4 release, so these commands also work without a global Yarn installation.

```bash
node .yarn/releases/yarn-4.12.0.cjs install --immutable
node .yarn/releases/yarn-4.12.0.cjs studio:setup
node .yarn/releases/yarn-4.12.0.cjs dev
```

Open [the portfolio](http://127.0.0.1:3000) and [Studio](http://127.0.0.1:3000/studio). `studio:setup` creates a random `STUDIO_PASSWORD` in the ignored `.env.local` file and preserves an existing password. Read it locally to sign in. Restart the server after changing environment variables. The rest of the supported configuration is listed in [`.env.example`](.env.example).

The local database starts at `.portfolio/content.db`. The first run initializes it with the examples in [`src/lib/seed.ts`](src/lib/seed.ts). Review the example biography, roles, projects, contact information, and résumé before making the site public. There is no automated Sanity migration. Transfer any content you want to retain through Studio and upload its artwork again.

## Edit and publish

1. **Profile** controls identity, portrait, biography, location and clock, skills, interests, contact links, and menu labels. An empty contact field hides that link. **Career** and **Projects** let you add, edit, remove, and reorder entries. Projects have individual URLs and support uploaded covers or built-in illustrations. Under **Search and sharing** in Profile and each project, you can override page titles and search descriptions. Leave those fields blank to generate them from the published content.
2. **Résumé** controls the filename, Modern, Classic, Compact or Editorial template, accent color, A4 or US Letter, text size, and contact visibility. The name, headline, and summary can inherit the profile or use PDF-specific text. Add, hide, and reorder sections. Expand Experience or Selected projects to choose entries and tailor headings, details, descriptions and achievements independently. Use portfolio copy restores the linked wording. Skills and interests also support PDF-only edits.
3. **Preview PDF** renders the current edits. Inspect or download the actual PDF before saving or publishing. The bundled IBM Plex fonts cover Latin, Greek, and Cyrillic, including accented Latin and Vietnamese. Some scripts and emoji can have missing glyphs.
4. **Save draft** stores a private version. **Preview** opens the saved draft as a website, with access restricted to a signed-in Studio session. JPEG, PNG, and WebP images up to 4 MB and 25 megapixels are converted to WebP. Uploaded images are publicly available while they are referenced by a published portrait or project cover.
5. **Publish** applies the portfolio and résumé together. **Discard draft** reloads the current publication. **Restore previous** copies the most recent prior publication into the draft for review. Publish the restored draft to make it live. If a second tab saves first, Studio rejects the stale save and keeps the unsaved edits in that tab so you can copy them before reloading.

## Production configuration and backups

Run the Next.js app in a Node.js runtime with durable database storage. On a persistent Node host, set `PORTFOLIO_DATABASE_URL` to a `file:` URL on a mounted volume that survives deploys. On Vercel or another serverless host, configure a remote libSQL database and set `PORTFOLIO_DATABASE_TOKEN` to its server-side token. Use a separate database for preview environments. A Vercel or AWS Lambda deployment without a remote database serves the bundled examples and disables Studio.

Set `NEXT_PUBLIC_SITE_URL` to the canonical public HTTPS URL before building and set `STUDIO_PASSWORD` to a private value of at least 20 characters in your deployment environment. Use a generated password for the single editor. Keep the password and database token in server-side secret storage. Serve Studio over HTTPS and have the reverse proxy preserve the public `Host` header so Studio can verify the browser origin. Changing the password invalidates existing editor sessions.

Back up the full database, which holds the draft, live publication, previous publication, and uploaded image bytes. For a local file, use SQLite’s online backup command with the database path and a private backup location, such as the following command from the repository root.

```bash
umask 077
sqlite3 .portfolio/content.db ".backup '/private/backups/portfolio.db'"
```

For remote libSQL, use the provider’s database backup or export facility and include binary columns. Test your backups by restoring to a separate database and opening the site, Studio, an uploaded image, and the résumé from that copy.

## Checks

```bash
node .yarn/releases/yarn-4.12.0.cjs lint
node .yarn/releases/yarn-4.12.0.cjs typecheck
node .yarn/releases/yarn-4.12.0.cjs build
node .yarn/releases/yarn-4.12.0.cjs test
```

Playwright starts the production build on a separate port with a disposable database and a test password. It uses `/usr/bin/chromium` if available. Otherwise, run `node .yarn/releases/yarn-4.12.0.cjs playwright install chromium` or set `CHROMIUM_PATH` to an installed Chromium binary.
