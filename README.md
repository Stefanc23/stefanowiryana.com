# stefanowiryana.com

Stefano Wiryana’s portfolio lives inside an interactive workstation. It carries over the original SW logo and warm orange palette. The artwork and rigged Blender model of Emberwing are documented in [Artwork](docs/artwork.md).

On desktop, select a section or use the arrow keys and Enter. On phones and tablets, tap **Open portfolio** to zoom into the menu. Emberwing sits on the books on desktop and on the device on mobile. Tap or click to wake him, or wait for him to wake on his own. Click again or press and stroke to pet him. **Simple view** on the homepage opens the portfolio without the scene. **Scene view** brings it back, and the browser remembers the preference. The site falls back to Simple view if WebGL 2 is unavailable.

**Sound** starts soft wind, parchment turns and Emberwing’s trill. Hover or focus Sound to adjust ambience and effects separately. Your browser remembers the mix and mute state. Returning visitors may need to interact before playback resumes.

Next.js renders the public content on the server. `/profile`, `/career`, `/projects`, and `/projects/[slug]` can be opened directly. The site serves page metadata, social cards, a sitemap, and a downloadable PDF at `/resume`.

## Local setup

Use Node.js 22.13 or later. The repository includes its Yarn 4 release, so these commands also work without a global Yarn installation.

```bash
node .yarn/releases/yarn-4.12.0.cjs install --immutable
node .yarn/releases/yarn-4.12.0.cjs studio:setup
node .yarn/releases/yarn-4.12.0.cjs dev
```

Open [the portfolio](http://127.0.0.1:3000) and [Studio](http://127.0.0.1:3000/studio). `studio:setup` creates a random `STUDIO_PASSWORD` in the ignored `.env.local` file and preserves an existing password. Local passwords require `STUDIO_LOCAL_TEST=true`, a loopback host and a local database. Read the value locally to sign in. Restart the server after changing environment variables. The rest of the supported configuration is listed in [`.env.example`](.env.example).

The local database starts at `.portfolio/content.db`. The first run initializes it with the examples in [`src/lib/seed.ts`](src/lib/seed.ts). Review the example biography, roles, projects, contact information, and résumé before making the site public. There is no automated Sanity migration. Transfer any content you want to retain through Studio and upload its artwork again.

### Local sessions and the production mirror

During `next dev`, signing in to Studio takes a snapshot of the published portfolio and its referenced images. Drafts, uploads, résumé settings and publications belong to that login. Tabs sharing the session cookie share the same edits. Another browser session sees its own snapshot. Sign out to erase your copy and sign back in to refresh it. The cookie lasts for the browser session, with an eight-hour server limit. Expired rows are cleared on the next login attempt. For a deliberate reset, use Sign out since browsers may restore session cookies.

Until the production database has been initialized, leave both source settings blank. The local published copy supplies the baseline. Once production is ready, add the following to the ignored `.env.local` and restart the dev server.

- Set `PORTFOLIO_SOURCE_URL` to the production Turso database URL.
- Set `PORTFOLIO_SOURCE_TOKEN` to a separate [read-only Turso token](https://docs.turso.tech/cli/db/tokens/create). Keep the production write token off the development machine.

Signed-out local requests read current published data. The source reader issues only SELECT queries for published content and visible images. It never initializes the remote schema. It will surface connection errors if a configured source cannot be read. The development server always uses a local file for writes. Local authentication and rate limits are separate from hosted authentication.

## Edit and publish

1. **Profile** controls identity, portrait, biography, location and clock, skills, interests, contact links, and menu labels. An empty contact field hides that link. **Career** and **Projects** let you add, edit, remove, and reorder entries. Projects have individual URLs and support uploaded covers or built-in illustrations. Under **Search and sharing** in Profile and each project, you can override page titles and search descriptions. Leave those fields blank to generate them from the published content.
2. **Résumé** controls the filename, Modern, Classic, Compact or Editorial template, accent color, A4 or US Letter, text size, and contact visibility. The name, headline, and summary can inherit the profile or use PDF-specific text. Add, hide, and reorder sections. Expand Experience or Selected projects to choose entries and tailor headings, details, descriptions and achievements independently. Use portfolio copy restores the linked wording. Skills and interests also support PDF-only edits. The live PDF appears alongside the editor on wider screens and below it on narrow screens. It refreshes after you pause typing, without saving or publishing. Preview PDF opens a larger view.
3. **Preview PDF** renders the current edits. Inspect or download the actual PDF before saving or publishing. The bundled IBM Plex fonts cover Latin, Greek, and Cyrillic, including accented Latin and Vietnamese. Some scripts and emoji can have missing glyphs.
4. **Save draft** stores a private version. **Preview** opens the saved draft as a website, with access restricted to a signed-in Studio session. JPEG, PNG, and WebP images up to 4 MB and 25 megapixels are converted to WebP. Uploaded images are publicly available while they are referenced by a published portrait or project cover.
5. **Publish** applies the portfolio and résumé together. **Discard draft** reloads the current publication. **Restore previous** copies the most recent prior publication into the draft for review. Publish the restored draft to make it live. If a second tab saves first, Studio rejects the stale save and keeps the unsaved edits in that tab so you can copy them before reloading.

## Production configuration and backups

For Vercel project `stfn`, use Production-scoped settings. Use the Turso database URL for `PORTFOLIO_DATABASE_URL` and its write-capable token for `PORTFOLIO_DATABASE_TOKEN`. Configure the two authenticator secrets below and `NEXT_PUBLIC_SITE_URL=https://stefanowiryana.com`. Leave local test, password and source variables unset on Vercel. Keep preview deployments separate.

Before launch, confirm the domain, repository, production branch and rollback deployment. Back up an existing database before initializing this schema. Review the initial portfolio content. The first production read initializes an empty database using the bundled content. After deployment check the public routes, media, sitemap, résumé PDF and Studio login with the enrolled authenticator. Then connect the local read-only source and verify that a local edit stays private.

Run the Next.js app in a Node.js runtime with durable database storage. On a persistent Node host, set `PORTFOLIO_DATABASE_URL` to a `file:` URL on a mounted volume that survives deploys. On Vercel or another serverless host, configure a remote libSQL database and set `PORTFOLIO_DATABASE_TOKEN` to its server-side token. Use a separate database for preview environments. A Vercel or AWS Lambda deployment without a remote database serves the bundled examples and disables Studio.

Set `NEXT_PUBLIC_SITE_URL` to your canonical HTTPS address. Serve Studio over HTTPS with the public Host header preserved. Keep database credentials in server-side secret storage.

### Authenticator sign-in

1. Run `node scripts/setup-authenticator.mjs` on your computer. It creates a private, ignored `.env.authenticator.local` file and preserves any existing enrollment.
2. In your authenticator, add a time-based account named Portfolio Studio using only the value after `STUDIO_TOTP_SECRET=`. Use six digits, SHA-1 and a 30-second interval. Keep a recovery copy of the secret in a password manager.
3. Set `STUDIO_TOTP_SECRET` from that file and `STUDIO_ENCRYPTION_KEY` from the independent, ignored `.env.studio-key.local` in your hosting secret manager. Keep a private backup of both. Remove `STUDIO_PASSWORD` and `STUDIO_LOCAL_TEST` there. Restart and use a fresh authenticator code at `/studio`. Each time step is accepted once, with one step of clock drift.
4. In **Studio → Security**, generate a new enrollment key. Add a separate account, save a private backup and verify fresh codes from both accounts. Closing before activation discards the proposal. Activation signs out other sessions and stores the replacement encrypted in the persistent database. Keep the encryption key stable across deployments. You can remove the bootstrap secret from hosting after verifying the new login.
5. For lost-device recovery, use the backup of the active enrollment key. If unavailable, take Studio offline, back up the database, set a fresh bootstrap secret on the host, clear `studio_authenticator` and `studio_sessions` in one database transaction, then restart and enroll. The original bootstrap secret alone cannot override an existing enrollment. Test with disposable secrets and a separate database locally.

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
