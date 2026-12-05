# WEAVENTRA Sanity migration

Run these commands from the repository root. The first command is read-only with respect to Sanity. The execute command uploads mapped image assets and creates product drafts; it never publishes or replaces a document.

```powershell
npm run sanity:migrate -- --dry-run
npm run sanity:migrate -- --execute
```

Alt text is optional in `sanity/schema.ts`. The migration omits `alt` when the mapped source `altText` is blank and preserves a supplied source value. It never generates alt text. The three runner labels remain preserved without structured dimensions. Unmatched images are excluded.

## Token setup

Create a Sanity project token with write permission in Sanity Manage under **Project → Settings → API → Tokens**. Add it to the ignored `.env` file in the repository root with:

```dotenv
SANITY_API_WRITE_TOKEN=your_private_write_token
```

`.env*` is already ignored by Git. Keep this token out of client code and all `NEXT_PUBLIC_*` variables. The script loads it locally with dotenv and never prints it. Dry run does not require a token.

## Safety and recovery

The script validates CSV inputs and local files, records uploaded asset IDs and draft creation state in `migration-manifest.json`, writes final asset-backed documents to `weaventra-products.final.ndjson`, checks published and draft IDs before uploading, uses Sanity's fail-on-existing draft creation action, and verifies draft/image-reference counts. It records separate image and document failures in `migration-report.json`. Re-run the execute command to resume after correcting a partial failure. Never remove or edit the manifest while recovering a migration.

The current expected plan is 61 mapped image references across 37 product drafts. Sanity may deduplicate identical binary assets, so the actual number of newly created assets can be lower. No unmatched image should be uploaded.
