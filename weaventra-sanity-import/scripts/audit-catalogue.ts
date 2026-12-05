import fs from "node:fs";
import path from "node:path";
import { catalog, details, products, allowedCategories, inventoryRows, out, rootDir, productMainPath, productGalleryPaths, parseCsv } from "./common";

const inventory = inventoryRows();
const exportRows = parseCsv(fs.readFileSync(out("weaventra-products.csv"), "utf8"));
const allIds = catalog.map((p) => p.id);
const duplicateValues = (values: string[]) => [...new Set(values.filter(Boolean).filter((v, i) => values.indexOf(v) !== i))];
const issues = {
  duplicateCatalogIds: duplicateValues(allIds),
  duplicateSkus: duplicateValues(exportRows.map((p) => p.sku)),
  duplicateSkuProducts: duplicateValues(exportRows.map((p) => p.sku)).map((sku) => ({ sku, catalogIds: exportRows.filter((p) => p.sku === sku).map((p) => p.catalogId) })),
  duplicateSlugs: duplicateValues(products.map((p) => p.slug)),
  missingCatalogId: products.filter((p) => !p.id),
  missingSku: products.filter((p) => !p.sku).map((p) => p.id),
  missingName: products.filter((p) => !p.name).map((p) => p.id),
  missingDescription: products.filter((p) => !p.description).map((p) => p.id),
  missingCategory: products.filter((p) => !p.category).map((p) => p.id),
  invalidCategories: products.filter((p) => !allowedCategories.includes(p.category)).map((p) => ({ id: p.id, category: p.category })),
  missingMainImage: products.filter((p) => !p.image).map((p) => p.id),
  missingLocalMainImage: products.filter((p) => !productMainPath(p) || !fs.existsSync(path.resolve(rootDir, "public", productMainPath(p).slice(1)))).map((p) => ({ id: p.id, image: p.image })),
  missingDetails: products.filter((p) => !details[p.id]).map((p) => p.id),
  missingSpecs: products.filter((p) => !details[p.id]?.specs || Object.keys(details[p.id].specs).length === 0).map((p) => p.id),
  sizeLabelsWithoutStructuredDimensions: products.flatMap((p) => {
    const spec = details[p.id]?.specs ?? {};
    const values = [spec.Size, ...(typeof spec.Sizes === "string" ? spec.Sizes.split(/,\s*/) : [])].filter(Boolean);
    return values.filter((v) => !/^\s*\d+(?:\.\d+)?\s*(?:x|Ã—)\s*\d+(?:\.\d+)?\s*(?:ft|in|cm|m)\s*$/i.test(v)).map((v) => ({ id: p.id, value: v }));
  }),
  missingVariants: products.filter((p) => !Array.isArray(details[p.id]?.variants)).map((p) => p.id),
  unmatchedLocalImages: inventory.filter((x) => x.mappingStatus === "unmatched").map((x) => x.relativePath),
  missingGalleryImages: products.filter((p) => (details[p.id]?.images ?? []).length === 0).map((p) => p.id),
};
const duplicateHashes = new Set(inventory.filter((x) => x.duplicateGroup).map((x) => x.duplicateGroup));
const mappedProductIds = new Set(inventory.filter((x) => x.mappingStatus === "mapped").map((x) => x.mappedCatalogId));
const inventoryByPath = new Set(inventory.map((x) => x.full));
const productsWithCompleteDeclaredImageMap = products.filter((p) => {
  const paths = [productMainPath(p), ...productGalleryPaths(p)];
  return paths.length > 0 && paths.every((img) => inventoryByPath.has(path.resolve(rootDir, "public", img.slice(1))));
});
const data = {
  sourceFiles: ["data/product-catalog.json", "data/product-details.json", "data/weaventra-prompt-images.json"],
  correctedExportSkus: exportRows.filter((p) => ["hands-carp-sp-29-a", "hands-carp-sp-29-b"].includes(p.catalogId)).map((p) => ({ catalogId: p.catalogId, sku: p.sku })),
  counts: {
    catalogRecords: catalog.length,
    productDetailRecords: Object.keys(details).length,
    joinedCatalogDetailPairs: catalog.filter((p) => Boolean(details[p.id])).length,
    uniqueCatalogIds: new Set(allIds).size,
    duplicateSourceProductRecords: allIds.length - new Set(allIds).size,
    likelyRugProducts: products.length,
    editorialOrCollectionRecordsExcludedFromProductExport: catalog.length - products.length,
    promptImageDatasetEntries: 40,
    promptImageEntriesAreAdditionalProductRecords: 0,
    imageFiles: inventory.length,
    uniqueImageFilesBySha256: new Set(inventory.map((x) => x.imageHash)).size,
    exactDuplicateImageFiles: inventory.length - new Set(inventory.map((x) => x.imageHash)).size,
    exactDuplicateGroups: duplicateHashes.size,
    productsWithMainAndGalleryImageMappings: products.filter((p) => Boolean(p.image && details[p.id]?.images?.length)).length,
    productsWithAnyMappedImage: mappedProductIds.size,
    productsWithCompleteDeclaredImageMappings: productsWithCompleteDeclaredImageMap.length,
    productsWithoutGalleryImages: products.filter((p) => !(details[p.id]?.images ?? []).length).length,
    productsWithSourceDraftStatus: products.filter((p) => p.status === "draft").length,
  },
  issues,
  notes: [
    "Product-catalog.json contains 69 product-shaped records. The 32 records with WV-DATASET IDs and editorial subcategories represent site imagery/collections, not sellable rugs; they are excluded from product exports but remain untouched in source data.",
    "All 69 catalog IDs join to 69 detail records. The 138 source rows are complementary catalog/detail records, not duplicate products.",
    "The 40-record prompt image JSON is an image/creative index. It is not added to the product count; exact local file relationships are matched independently.",
    "NDJSON omits image fields until Sanity assets are uploaded; image paths remain in CSV and image mapping. It is not final-import ready.",
  ],
};
fs.mkdirSync(out(), { recursive: true });
fs.writeFileSync(out("audit-results.json"), JSON.stringify(data, null, 2) + "\n");

const list = (items: any[]) => items.length ? items.map((x) => `- ${typeof x === "string" ? x : JSON.stringify(x)}`).join("\n") : "- None found.";
const auditMarkdown = `# WEAVENTRA catalogue audit\n\n## Catalogue summary\n\n- Catalog source records: ${data.counts.catalogRecords}.\n- Product detail records: ${data.counts.productDetailRecords}.\n- Joined catalog/detail pairs: ${data.counts.joinedCatalogDetailPairs}.\n- Unique rug products exported: ${data.counts.likelyRugProducts}.\n- Editorial/collection records excluded from product export: ${data.counts.editorialOrCollectionRecordsExcludedFromProductExport}.\n- Duplicate catalog IDs: ${data.counts.duplicateSourceProductRecords}.\n- Local image files inventoried: ${data.counts.imageFiles}.\n- Unique files by SHA-256: ${data.counts.uniqueImageFilesBySha256}.\n- Exact duplicate image files: ${data.counts.exactDuplicateImageFiles}.\n- Rug products with a complete mapping for all declared local main/gallery paths: ${data.counts.productsWithCompleteDeclaredImageMappings}/${data.counts.likelyRugProducts}.\n- Products with no source gallery images: ${data.counts.productsWithoutGalleryImages}.\n\nThe 69 catalog records include 37 likely sellable rug records (10 legacy rugs, 15 WV-RUG concepts, and 12 WV-UPLOAD rugs) plus 32 editorial/collection records. This classification follows the existing WV-DATASET ID prefix and editorial subcategory values. The 40-entry prompt image index is an image index and adds no products. The 69 detail records join one-to-one with catalog IDs; they are complementary tables, not duplicated products.\n\n## Applied CSV corrections\n\n${list(data.correctedExportSkus.map((p) => p.catalogId + ": SKU " + p.sku))}\n\n## Confirmed problems\n\n### Duplicate identifiers\n\n- Duplicate catalog IDs: ${issues.duplicateCatalogIds.length}.\n- Duplicate SKUs: ${issues.duplicateSkus.length}. Source SKU value(s): ${issues.duplicateSkus.join(", ") || "none"}. Records: ${issues.duplicateSkuProducts.map((x) => x.sku + ": " + x.catalogIds.join(", ")).join("; ") || "none"}.\n- Duplicate slugs: ${issues.duplicateSlugs.length}.\n\n### Missing required product fields\n\n- Missing catalog IDs: ${issues.missingCatalogId.length}.\n- Missing SKUs: ${issues.missingSku.length}.\n- Missing names: ${issues.missingName.length}.\n- Missing descriptions: ${issues.missingDescription.length}.\n- Missing categories: ${issues.missingCategory.length}.\n- Missing main image references: ${issues.missingMainImage.length}.\n- Main image references missing from local files: ${issues.missingLocalMainImage.length}.\n- Missing detail records/specifications/variant arrays: ${issues.missingDetails.length}/${issues.missingSpecs.length}/${issues.missingVariants.length}.\n\n### Classification and measurements\n\n- Category values outside Sanity's allowed list: ${issues.invalidCategories.length}.\n- Size labels without parseable width, length, and unit: ${issues.sizeLabelsWithoutStructuredDimensions.length}; labels are preserved as \`label\` values (including \`runner\`) and are not guessed into dimensions.\n\n### Image relationship review\n\n- Explicitly linked product images: ${inventory.filter((x) => x.mappingStatus === "mapped").length}.\n- Local images unmatched to a sellable rug by explicit catalog/detail path: ${issues.unmatchedLocalImages.length}. These include brand, category, process, favicon, and other site imagery; they remain in the image mapping as unmatched.\n- Product records missing gallery images in source: ${issues.missingGalleryImages.length}. This is not treated as an error when a main image is identified.\n- Gallery view labels are unknown where source data does not identify a view.\n\n## Data quality details\n\nDuplicate SKUs:\n${list(issues.duplicateSkuProducts.map((x) => x.sku + ": " + x.catalogIds.join(", ")))}\n\nUnmatched local image paths (full list is in \`weaventra-image-mapping.csv\`):\n${list(issues.unmatchedLocalImages)}\n\n## Import readiness\n\n- Structurally valid intermediate NDJSON documents: see \`validation-results.json\`.\n- Manual review required: structured dimensions for ${issues.sizeLabelsWithoutStructuredDimensions.map((x) => x.id + " (" + x.value + ")").join(", ")}.\n- Products ready for final Sanity import: 0 until main/gallery image asset references are uploaded and inserted.\n- Sanity assets to upload: ${inventory.filter((x) => x.mappingStatus === "mapped").length} distinct mapped local image files (verify duplicate references before upload).\n- Final import state: NOT READY. NDJSON deliberately omits image/image gallery fields instead of putting local paths into Sanity asset fields.\n\n## Assumptions and limits\n\n${data.notes.map((n) => "- " + n).join("\n")}\n- Image ownership is asserted only for exact local paths referenced by product-catalog.json or product-details.json. No visual matching was performed.\n- No alt text is generated because no source alt text exists; author it before asset import.\n`;
fs.writeFileSync(out("weaventra-catalogue-audit.md"), auditMarkdown, "utf8");

const mappingMarkdown = `# Sanity field mapping\n\nSource files: \`data/product-catalog.json\` and \`data/product-details.json\`. Target schema was inspected in \`sanity/schema.ts\`. CSV retains source-only values even when the current product schema has no destination. NDJSON omits unsupported fields.\n\n| Source field | Destination | Data type / transformation | Compatibility / review |\n|---|---|---|---|\n| \`id\` | \`catalogId\` | string, preserved exactly | Direct; required and unique. |\n| \`imageGroupId\` | \`imageGroupId\` | string | Direct. |\n| \`name\`, \`slug\`, \`brand\`, \`sku\` | same | strings; slug becomes \`{current}\` | Direct. Export values: hands-carp-sp-29-a = sp 29 A; hands-carp-sp-29-b = sp 30 B. Source catalog remains unchanged. |\n| \`description\`, detail \`longDescription\`, \`features\` | same | text and string array | Direct. |\n| \`price\`, \`priceOnRequest\`, \`salePrice\`, \`stock\`, \`stockKnown\` | same | number/boolean | Direct; no prices or stock are fabricated. |\n| \`category\`, \`categoryId\`, \`subcategory\`, \`tags\`, \`status\`, \`featured\` | same | controlled category strings, strings, arrays, boolean | All exported categories match allowed values. Source \`draft\` records use deterministic Sanity draft IDs and business \`status: active\`; draft state is carried by the ID. Featured is missing in source, so it stays blank in CSV and is omitted from NDJSON; no default is assumed during dataset import. |\n| \`image\` | \`image\` object | local path stays in CSV/mapping; Sanity \`asset._ref\` not available yet; alt text remains blank because source has no alt text | Not ready until asset upload and reference replacement. |\n| detail \`images[]\` | \`images[]\` image objects | paths and unresolved view metadata in CSV; alt text is blank because source has none; no Sanity image objects emitted yet | Not ready until upload; view remains \`unknown\` without source evidence. |\n| detail \`variants[]\` | \`variants[]\` / productVariant | object array; values preserved; deterministic \`_key\` added if variants exist | Compatible; source arrays currently empty. |\n| detail \`specs.Colors\` | \`specs.colors\` | comma-delimited source string split into string array | Transformation; raw source object retained in CSV \`sourceRawSpecs\`. |\n| \`Construction\`, \`Design\`, \`Design Material\`, \`Ground Material\`, \`Quality\`, \`Style\`, \`Technique\` | camelCase fields in \`specs\` | strings | Direct with key-name mapping. |\n| \`Materials\` | \`specs.materials\` | comma-delimited source string split into string array | Transformation; raw value retained in CSV. |\n| \`Size\` | \`specs.size\` | rugSize object; dimensions parsed only when the source label explicitly includes two dimensions and a unit; original label retained | Some labels lack dimensions and remain label-only; manual review for accurate physical measurements. |\n| \`Sizes\` | \`specs.sizes[]\` | array of rugSize objects; preserves each label; no unit conversion | Compatible; \`runner\` is preserved label-only. |\n| \`Dataset section\`, \`Image group\`, \`Image views\`, \`Source\` | \`importMetadata.datasetSection/imageGroup/imageViews/source\` | strings | Direct with key-name mapping. |\n| \`rating\`, \`reviewCount\` | same | number | Direct. |\n| \`createdAt\` | no current Sanity field | ISO-like date retained in CSV | Source-only; omitted from NDJSON because the existing schema has no createdAt. Sanity system timestamps remain available. |\n| detail \`reviews[]\` | no current Sanity field | source JSON retained in CSV \`sourceReviews\` | Source-only; excluded from NDJSON rather than adding unsupported fields. |\n\n## Migration-specific blockers\n\n1. Sanity image fields require uploaded asset references. NDJSON omits image fields; it is an intermediate representation, not final-import-ready.\n2. The supplied corrections remove the duplicate SKU from the export; the source catalog is unchanged.\n3. Featured is missing in source and is omitted rather than defaulted.\n\n4. The \`runner\` size labels are preserved without invented measurements.\n5. Product reviews have no destination in the current schema; their full JSON is retained in the CSV for a future schema decision.\n`;
fs.writeFileSync(out("weaventra-sanity-field-mapping.md"), mappingMarkdown, "utf8");
console.log(JSON.stringify(data.counts, null, 2));
