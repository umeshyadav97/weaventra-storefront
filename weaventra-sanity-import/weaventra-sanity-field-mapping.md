# Sanity field mapping

Source files: `data/product-catalog.json` and `data/product-details.json`. Target schema was inspected in `sanity/schema.ts`. CSV retains source-only values even when the current product schema has no destination. NDJSON omits unsupported fields.

| Source field | Destination | Data type / transformation | Compatibility / review |
|---|---|---|---|
| `id` | `catalogId` | string, preserved exactly | Direct; required and unique. |
| `imageGroupId` | `imageGroupId` | string | Direct. |
| `name`, `slug`, `brand`, `sku` | same | strings; slug becomes `{current}` | Direct. Export values: hands-carp-sp-29-a = sp 29 A; hands-carp-sp-29-b = sp 30 B. Source catalog remains unchanged. |
| `description`, detail `longDescription`, `features` | same | text and string array | Direct. |
| `price`, `priceOnRequest`, `salePrice`, `stock`, `stockKnown` | same | number/boolean | Direct; no prices or stock are fabricated. |
| `category`, `categoryId`, `subcategory`, `tags`, `status`, `featured` | same | controlled category strings, strings, arrays, boolean | All exported categories match allowed values. Source `draft` records use deterministic Sanity draft IDs and business `status: active`; draft state is carried by the ID. Featured is missing in source, so it stays blank in CSV and is omitted from NDJSON; no default is assumed during dataset import. |
| `image` | `image` object | local path stays in CSV/mapping; Sanity `asset._ref` not available yet; alt text remains blank because source has no alt text | Not ready until asset upload and reference replacement. |
| detail `images[]` | `images[]` image objects | paths and unresolved view metadata in CSV; alt text is blank because source has none; no Sanity image objects emitted yet | Not ready until upload; view remains `unknown` without source evidence. |
| detail `variants[]` | `variants[]` / productVariant | object array; values preserved; deterministic `_key` added if variants exist | Compatible; source arrays currently empty. |
| detail `specs.Colors` | `specs.colors` | comma-delimited source string split into string array | Transformation; raw source object retained in CSV `sourceRawSpecs`. |
| `Construction`, `Design`, `Design Material`, `Ground Material`, `Quality`, `Style`, `Technique` | camelCase fields in `specs` | strings | Direct with key-name mapping. |
| `Materials` | `specs.materials` | comma-delimited source string split into string array | Transformation; raw value retained in CSV. |
| `Size` | `specs.size` | rugSize object; dimensions parsed only when the source label explicitly includes two dimensions and a unit; original label retained | Some labels lack dimensions and remain label-only; manual review for accurate physical measurements. |
| `Sizes` | `specs.sizes[]` | array of rugSize objects; preserves each label; no unit conversion | Compatible; `runner` is preserved label-only. |
| `Dataset section`, `Image group`, `Image views`, `Source` | `importMetadata.datasetSection/imageGroup/imageViews/source` | strings | Direct with key-name mapping. |
| `rating`, `reviewCount` | same | number | Direct. |
| `createdAt` | no current Sanity field | ISO-like date retained in CSV | Source-only; omitted from NDJSON because the existing schema has no createdAt. Sanity system timestamps remain available. |
| detail `reviews[]` | no current Sanity field | source JSON retained in CSV `sourceReviews` | Source-only; excluded from NDJSON rather than adding unsupported fields. |

## Migration-specific blockers

1. Sanity image fields require uploaded asset references. NDJSON omits image fields; it is an intermediate representation, not final-import-ready.
2. The supplied corrections remove the duplicate SKU from the export; the source catalog is unchanged.
3. Featured is missing in source and is omitted rather than defaulted.
4. The `runner` size labels are preserved without invented measurements.
5. Product reviews have no destination in the current schema; their full JSON is retained in the CSV for a future schema decision.
