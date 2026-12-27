# stefanowiryana.com

Stefano Wiryana’s portfolio lives inside an interactive workstation. It carries over the original SW logo and warm orange palette. The artwork and rigged Blender model of Emberwing are documented in [Artwork](docs/artwork.md).

On desktop, select a section or use the arrow keys and Enter. On phones and tablets, tap **Open portfolio** to zoom into the menu. Emberwing sits on the books on desktop and on the device on mobile. Tap or click to wake him, or wait for him to wake on his own. Click again or press and stroke to pet him. **Simple view** on the homepage opens the portfolio without the scene. **Scene view** brings it back, and the browser remembers the preference. The site falls back to Simple view if WebGL 2 is unavailable.

**Sound** starts soft wind, parchment turns and Emberwing’s trill. Hover or focus Sound to adjust ambience and effects separately. Your browser remembers the mix and mute state. Returning visitors may need to interact before playback resumes.

Next.js renders the public content on the server. `/profile`, `/career`, `/projects`, and `/projects/[slug]` can be opened directly. The site serves page metadata, social cards, a sitemap, and an inline PDF preview at `/resume` that opens in a new tab and can be downloaded from the viewer.

## Project evolution

| Version      | Features                                                                                                                                                                                              |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| V1           | Next.js 12 and TypeScript portfolio with React Bricks, Tailwind CSS, a blog and sitemap generation.                                                                                                   |
| V2           | Next.js App Router, React Three Fiber scenes, interactive navigation, Sanity project case studies and Vercel analytics.                                                                               |
| V3 (current) | Next.js 16 workstation with responsive scenes, an animated Emberwing, sound controls, accessible Simple view, a custom Studio, live résumé builder and PDF downloads. Portfolio data lives in libSQL. |

The V1 and V2 implementations remain available on the `origin/v1` and `origin/v2` branches. V3 removes the Sanity runtime integration.

## Local setup

Install Node.js 24.x, then run these commands from the repository root.

```bash
cp -n .env.example .env.local
node .yarn/releases/yarn-4.12.0.cjs install --immutable
node scripts/setup-authenticator.mjs
node .yarn/releases/yarn-4.12.0.cjs dev
```

Open [the portfolio](http://127.0.0.1:3000/) or [Studio](http://127.0.0.1:3000/studio). Enroll the `STUDIO_TOTP_SECRET` from your private `.env.local` in an authenticator using SHA-1, six digits and 30-second periods. Keep a recovery copy in your password manager. The setup script preserves existing keys. Restart Next.js after changing environment variables.

### Local data and Turso

Without a source configured, development uses `.portfolio/content.db` and bundled examples from `src/lib/seed.ts`. To mirror production, set `PORTFOLIO_SOURCE_URL` and `PORTFOLIO_SOURCE_TOKEN` in `.env.local` using the Turso URL and a read-only token. The source supplies published content and referenced images. Each Studio login takes a local snapshot. Drafts, uploads, résumé edits and local publications are isolated by login. Sign out to discard that session. Tabs sharing a login share its edits. An empty source uses the bundled examples.

Keep the production write token on the server. Never commit `.env.local` or share credentials. See [the environment example](.env.example) for all supported variables.

## Edit and publish

1. **Profile** controls identity, portrait, biography, location and clock, skills, interests, contact links, and menu labels. An empty contact field hides that link. **Career** and **Projects** let you add, edit, remove, and reorder entries. Projects have individual URLs and support uploaded covers or built-in illustrations. Under **Search and sharing** in Profile and each project, you can override page titles and search descriptions. Leave those fields blank to generate them from the published content.
2. **Résumé** controls the filename, Modern, Classic, Compact or Editorial template, accent color, A4 or US Letter, text size, and contact visibility. The name, headline, and summary can inherit the profile or use PDF-specific text. Add, hide, and reorder sections. Expand Experience or Selected projects to choose entries and tailor headings, details, descriptions and achievements independently. Use portfolio copy restores the linked wording. Skills and interests also support PDF-only edits. The live PDF appears alongside the editor on wider screens and below it on narrow screens. It refreshes after you pause typing, without saving or publishing. Preview PDF opens a larger view.
3. **Preview PDF** renders the current edits. Inspect or download the actual PDF before saving or publishing. The bundled IBM Plex fonts cover Latin, Greek, and Cyrillic, including accented Latin and Vietnamese. Some scripts and emoji can have missing glyphs.
4. **Save draft** stores a private version. **Preview** opens the saved draft as a website, with access restricted to a signed-in Studio session. JPEG, PNG, and WebP images up to 4 MB and 25 megapixels are converted to WebP. Uploaded images are public when referenced by a published portrait or project cover. Local development publications remain session scoped.
5. **Publish** applies the portfolio and résumé together. **Discard draft** reloads the current publication. **Restore previous** copies the most recent prior publication into the draft for review. Publish the restored draft to make it live. If a second tab saves first, Studio rejects the stale save and keeps the unsaved edits in that tab so you can copy them before reloading.

## Production configuration and backups

For Vercel project `stfn`, configure Production environment variables with the Turso URL in `PORTFOLIO_DATABASE_URL`, a write-capable token in `PORTFOLIO_DATABASE_TOKEN`, and the two Studio secrets below. Set `NEXT_PUBLIC_SITE_URL` to `https://www.stefanowiryana.com`. Leave local test, password and source variables unset in production. Use a separate database for previews.

The first production request initializes an empty database with bundled content. For an existing local portfolio, import its published data and media before deployment using the guarded script below. Back up existing remote data before any import.

```bash
node --env-file=.env.local scripts/import-portfolio.mjs
```

The import uses `PORTFOLIO_SOURCE_URL` and a temporary `PORTFOLIO_IMPORT_TOKEN` in the private environment. It accepts an empty destination and copies only published portfolio content and media, excluding sessions and authentication records. Remove the temporary import token after use. After deployment verify the public routes, sitemap, résumé and Studio login.

### Authenticator sign-in

1. Run `node scripts/setup-authenticator.mjs` on your computer. It adds missing authenticator and encryption keys to the private, ignored `.env.local` file and preserves existing keys.
2. In your authenticator, add a time-based account named Portfolio Studio using only the value after `STUDIO_TOTP_SECRET=`. Use six digits, SHA-1 and a 30-second interval. Keep a recovery copy of the secret in a password manager.
3. Set `STUDIO_TOTP_SECRET` and `STUDIO_ENCRYPTION_KEY` from `.env.local` in your hosting secret manager. Keep a private backup of both. Remove `STUDIO_PASSWORD` and `STUDIO_LOCAL_TEST` there. Restart and use a fresh authenticator code at `/studio`. Each time step is accepted once, with one step of clock drift.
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
