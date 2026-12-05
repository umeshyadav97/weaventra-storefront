# WEAVENTRA catalogue audit

## Catalogue summary

- Catalog source records: 69.
- Product detail records: 69.
- Joined catalog/detail pairs: 69.
- Unique rug products exported: 37.
- Editorial/collection records excluded from product export: 32.
- Duplicate catalog IDs: 0.
- Local image files inventoried: 92.
- Unique files by SHA-256: 92.
- Exact duplicate image files: 0.
- Rug products with a complete mapping for all declared local main/gallery paths: 37/37.
- Products with no source gallery images: 19.

The 69 catalog records include 37 likely sellable rug records (10 legacy rugs, 15 WV-RUG concepts, and 12 WV-UPLOAD rugs) plus 32 editorial/collection records. This classification follows the existing WV-DATASET ID prefix and editorial subcategory values. The 40-entry prompt image index is an image index and adds no products. The 69 detail records join one-to-one with catalog IDs; they are complementary tables, not duplicated products.

## Applied CSV corrections

- hands-carp-sp-29-a: SKU sp 29 A
- hands-carp-sp-29-b: SKU sp 30 B

## Confirmed problems

### Duplicate identifiers

- Duplicate catalog IDs: 0.
- Duplicate SKUs: 0. Source SKU value(s): none. Records: none.
- Duplicate slugs: 0.

### Missing required product fields

- Missing catalog IDs: 0.
- Missing SKUs: 0.
- Missing names: 0.
- Missing descriptions: 0.
- Missing categories: 0.
- Missing main image references: 0.
- Main image references missing from local files: 0.
- Missing detail records/specifications/variant arrays: 0/0/0.

### Classification and measurements

- Category values outside Sanity's allowed list: 0.
- Size labels without parseable width, length, and unit: 3; labels are preserved as `label` values (including `runner`) and are not guessed into dimensions.

### Image relationship review

- Explicitly linked product images: 61.
- Local images unmatched to a sellable rug by explicit catalog/detail path: 31. These include brand, category, process, favicon, and other site imagery; they remain in the image mapping as unmatched.
- Product records missing gallery images in source: 19. This is not treated as an error when a main image is identified.
- Gallery view labels are unknown where source data does not identify a view.

## Data quality details

Duplicate SKUs:
- None found.

Unmatched local image paths (full list is in `weaventra-image-mapping.csv`):
- app/favicon.ico
- public/rug-dhurries.png
- public/rug-flatwoven.png
- public/rug-hand-hooked.png
- public/rug-hand-knotted.png
- public/rug-hand-tufted.png
- public/rug-kilim.png
- public/rug-process/1.jpg
- public/rug-process/Binding.jpg
- public/rug-process/Clipping.jpg
- public/rug-process/colour-match-ars1400-check-1600w.webp
- public/rug-process/Cutting.jpg
- public/rug-process/different-shades-of-wool.webp
- public/rug-process/Dyeing.jpg
- public/rug-process/hand-knotting-weaving.jpg
- public/rug-process/hand-knotting.png
- public/rug-process/hand-tufting-detail.avif
- public/rug-process/hand-tufting-samples.webp
- public/rug-process/rug-detailing.jpg
- public/rug-process/rug-finishing.jpeg
- public/rug-process/rug-making-process.avif
- public/rug-process/Streching.jpg
- public/rug-process/Washing.jpg
- public/rug-process/weaving-techniques.jpg
- public/rug-process/Weaving.jpg
- public/rug-process/yarn-winding.png
- public/weaventra-home-hero.png
- public/weaventra-logo.png
- public/weaventra-our-story-living-room.png
- public/weaventra-woven-icon.png
- public/weaventra.png

## Import readiness

- Structurally valid intermediate NDJSON documents: see `validation-results.json`.
- Manual review required: structured dimensions for WV-RUG-004 (runner), WV-RUG-008 (runner), WV-RUG-013 (runner).
- Products ready for final Sanity import: 0 until main/gallery image asset references are uploaded and inserted.
- Sanity assets to upload: 61 distinct mapped local image files (verify duplicate references before upload).
- Final import state: NOT READY. NDJSON deliberately omits image/image gallery fields instead of putting local paths into Sanity asset fields.

## Assumptions and limits

- Product-catalog.json contains 69 product-shaped records. The 32 records with WV-DATASET IDs and editorial subcategories represent site imagery/collections, not sellable rugs; they are excluded from product exports but remain untouched in source data.
- All 69 catalog IDs join to 69 detail records. The 138 source rows are complementary catalog/detail records, not duplicate products.
- The 40-record prompt image JSON is an image/creative index. It is not added to the product count; exact local file relationships are matched independently.
- NDJSON omits image fields until Sanity assets are uploaded; image paths remain in CSV and image mapping. It is not final-import ready.
- Image ownership is asserted only for exact local paths referenced by product-catalog.json or product-details.json. No visual matching was performed.
- No alt text is generated because no source alt text exists; author it before asset import.
