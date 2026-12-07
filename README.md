# WEAVENTRA

WEAVENTRA is a rug catalogue and brand website focused on handcrafted rugs, traditional techniques, and contemporary design.

## Website sections

- Home, including rug categories and editorial imagery
- Product catalogue with image cards, category filters, sorting, grid and list views
- Rug process, About, and Contact pages
- Product detail pages, search, and cart enquiry links

## Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Project data

- `data/weaventra-15-products.json` contains the 15 core WEAVENTRA rugs.
- `data/weaventra-hands-carp-products.ts` contains the additional rug records.
- `data/weaventra-prompt-images.json` contains the 40 image dataset entries.
- `data/seed.ts` combines the product and image data used by the storefront.

The product and editorial images are illustrative references. Confirm final materials, availability, pricing, and provenance with WEAVENTRA before presenting them as confirmed stock.

## Contact and checkout

The cart links to the WEAVENTRA enquiry page. This project does not currently integrate payment processing or an order management backend. The contact form opens an email draft; the newsletter form still needs a mailing-list service to store subscriptions.

## Stack

- Next.js App Router, React, and TypeScript
- Tailwind CSS
- Base UI components and Lucide icons

## License

See `LICENSE` for the MIT license and its retained copyright notice.

## Product catalogue data

The Product Catalog, its category listings, and product detail pages now read published active product records from the Sanity production dataset through lib/sanity. The existing local product modules and JSON records are preserved in data/seed.ts and related data files for rollback and other storefront surfaces.

## Sanity publishing and Netlify revalidation

The storefront reads the public `production` dataset without a Sanity write token. Product queries are cached and tagged; publishing, archiving, or unpublishing a product should trigger the signed webhook below to invalidate the cache and affected routes. Netlify rebuilds are not required for product changes.

### Netlify environment variable

In the Netlify site settings, add `SANITY_REVALIDATE_SECRET` with a long random value and make it available to Functions. Use the same value as the Sanity webhook secret. Do not prefix it with `NEXT_PUBLIC_`. The local root `.env` may use the same variable for local webhook testing; `.env` is gitignored. `SANITY_API_WRITE_TOKEN` is for local migration scripts and is not needed by the storefront or webhook.

### Sanity webhook

In Sanity Manage, open project `dp7oth7d` → API → Webhooks and create a webhook with:

- URL: `https://<your-production-domain>/api/sanity/revalidate`
- Dataset: `production`
- Method: `POST`
- Events: create, update, and delete
- Filter: `_type == "product" || before()._type == "product"`
- Projection: `{ "_type": "product" }`
- Include drafts and all versions: off
- Secret: the same random value as Netlify's `SANITY_REVALIDATE_SECRET`

The filter catches product creation/publication, edits including Store visibility changes, and deletion/unpublishing. The published perspective in the storefront query continues to exclude drafts and the `status == "active"` condition continues to exclude archived/inactive products. The webhook verifies Sanity's signed request, waits for Content Lake consistency, expires the product data tag, and marks the catalog, search, category, and product-detail routes for revalidation. The next request regenerates the affected route using a live Sanity API read.
