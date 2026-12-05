import fs from "node:fs";
import { allowedCategories, out, products, catalog, details, rootDir, productMainPath, productGalleryPaths, parseCsv, specsFor, importMetadata, sizeObject } from "./common";

const file = out("weaventra-products.ndjson");
if (!fs.existsSync(file)) throw new Error("Missing weaventra-products.ndjson. Run generate-ndjson.ts first.");
const productCsvPath = out("weaventra-products.csv");
const mappingCsvPath = out("weaventra-image-mapping.csv");
const inventoryCsvPath = out("weaventra-image-inventory.csv");
const csvProducts = parseCsv(fs.readFileSync(productCsvPath, "utf8"));
const imageMappings = parseCsv(fs.readFileSync(mappingCsvPath, "utf8"));
const imageInventory = parseCsv(fs.readFileSync(inventoryCsvPath, "utf8"));
const lines = fs.readFileSync(file, "utf8").split(/\r?\n/).filter(Boolean);
const errors: string[] = []; const warnings: string[] = []; const manualReview: string[] = [];
const csvRows = (csvText: string) => {
  const rows: string[][] = []; let row: string[] = []; let field = ""; let quoted = false;
  const text = csvText.replace(/^\uFEFF/, "");
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"' && field === "") quoted = true;
    else if (ch === ",") { row.push(field); field = ""; }
    else if (ch === "\n") { row.push(field.replace(/\r$/, "")); rows.push(row); row = []; field = ""; }
    else field += ch;
  }
  if (quoted) throw new Error("unterminated quoted field");
  if (field.length || row.length) { row.push(field.replace(/\r$/, "")); rows.push(row); }
  const width = rows[0]?.length ?? 0;
  if (!width || rows.some((r) => r.length !== width)) throw new Error(`inconsistent CSV row width (expected ${width} columns)`);
  return rows;
};
for (const csvName of ["weaventra-products.csv", "weaventra-image-mapping.csv", "weaventra-image-inventory.csv"]) {
  const csvPath = out(csvName);
  if (!fs.existsSync(csvPath)) errors.push(`Missing ${csvName}.`);
  else try { csvRows(fs.readFileSync(csvPath, "utf8")); } catch (error) { errors.push(`${csvName}: ${String(error)}`); }
}
const docs: Record<string, any>[] = [];
for (let i = 0; i < lines.length; i++) {
  try { docs.push(JSON.parse(lines[i])); }
  catch { errors.push(`Line ${i + 1}: invalid JSON.`); }
}
const counts = {
  documents: docs.length,
  csvProducts: csvProducts.length,
  uniqueCsvCatalogIds: new Set(csvProducts.map((p) => p.catalogId)).size,
  duplicateCsvCatalogIds: 0,
  duplicateCsvSkus: 0,
  imageFiles: imageInventory.length,
  missingImageFiles: 0,
  duplicateImageFiles: 0,
  mappedProductImageRows: imageMappings.filter((m) => ["main", "gallery"].includes(m.imageRole)).length,
  imageMappingRelationshipFailures: 0,
  sourceDataDifferences: 0,
  draftDocuments: 0,
  documentsMissingMainImageFields: 0,
  documentsMissingGalleryFields: 0,
  productsWithoutSourceGallery: products.filter((p) => productGalleryPaths(p).length === 0).length,
  unresolvedMainImageAssetReferences: products.filter((p) => productMainPath(p)).length,
  unresolvedGalleryAssetReferences: products.reduce((sum, p) => sum + productGalleryPaths(p).length, 0),
};
const csvDuplicateCount = (values: string[]) => values.length - new Set(values.filter(Boolean)).size;
counts.duplicateCsvCatalogIds = csvDuplicateCount(csvProducts.map((p) => p.catalogId));
counts.duplicateCsvSkus = csvDuplicateCount(csvProducts.map((p) => p.sku));
if (csvProducts.length !== products.length) errors.push(`CSV has ${csvProducts.length} product rows; expected ${products.length}.`);
if (counts.duplicateCsvCatalogIds) errors.push("CSV contains duplicate catalog IDs.");
if (counts.duplicateCsvSkus) errors.push("CSV contains duplicate SKUs.");
const expectedSkuCorrections: Record<string, string> = { "hands-carp-sp-29-a": "sp 29 A", "hands-carp-sp-29-b": "sp 30 B" };
for (const [id, sku] of Object.entries(expectedSkuCorrections)) if (csvProducts.filter((p) => p.catalogId === id).length !== 1 || csvProducts.find((p) => p.catalogId === id)?.sku !== sku) errors.push(`Missing or incorrect corrected SKU for ${id}.`);
const cell = (value: unknown) => value == null ? "" : typeof value === "object" ? JSON.stringify(value) : String(value);
const canonical = (value: any): any => Array.isArray(value) ? value.map(canonical) : value && typeof value === "object" ? Object.fromEntries(Object.keys(value).sort().map((key) => [key, canonical(value[key])])) : value;
const sameJson = (a: unknown, b: unknown) => JSON.stringify(canonical(a)) === JSON.stringify(canonical(b));
const compareCell = (row: Record<string, string>, column: string, source: unknown, id: string) => {
  if ((row[column] ?? "") !== cell(source)) {
    counts.sourceDataDifferences++;
    errors.push(`${id}: CSV field ${column} differs from source.`);
  }
};
const mappedByProduct = new Map<string, Set<string>>();
for (const mapping of imageMappings) {
  if (mapping.altText) errors.push(`Image mapping ${mapping.relativePath}: alt text is not source-provided.`);
  if (mapping.imageRole === "unmatched" && mapping.catalogId) errors.push(`Unmatched image ${mapping.relativePath} is attached to ${mapping.catalogId}.`);
  if (["main", "gallery"].includes(mapping.imageRole)) {
    mappedByProduct.set(mapping.catalogId, new Set([...(mappedByProduct.get(mapping.catalogId) ?? []), `${mapping.imageRole}|${mapping.relativePath}`]));
  }
}
const hashCounts = new Map<string, number>();
for (const image of imageInventory) {
  const fullPath = `${rootDir}/${image.relativePath}`;
  if (!fs.existsSync(fullPath)) counts.missingImageFiles++;
  hashCounts.set(image.imageHash, (hashCounts.get(image.imageHash) ?? 0) + 1);
}
counts.duplicateImageFiles = imageInventory.length - new Set(imageInventory.map((x) => x.imageHash)).size;
if (counts.missingImageFiles) errors.push(`${counts.missingImageFiles} inventory image files are missing.`);
if (counts.duplicateImageFiles) warnings.push(`${counts.duplicateImageFiles} exact duplicate image files are present.`);
for (const row of csvProducts) {
  const source = catalog.find((p) => p.id === row.catalogId);
  const detail = details[row.catalogId];
  if (!source || !detail) { errors.push(`${row.catalogId}: source catalog/detail record missing.`); continue; }
  for (const [column, field] of Object.entries({
    catalogId: "id", imageGroupId: "imageGroupId", name: "name", slug: "slug", brand: "brand", description: "description",
    price: "price", priceOnRequest: "priceOnRequest", salePrice: "salePrice", category: "category", categoryId: "categoryId",
    subcategory: "subcategory", tags: "tags", status: "status", stock: "stock", stockKnown: "stockKnown", rating: "rating",
    reviewCount: "reviewCount", createdAt: "createdAt",
  })) compareCell(row, column, source[field], row.catalogId);
  const expectedSku = expectedSkuCorrections[row.catalogId] ?? source.sku;
  compareCell(row, "sku", expectedSku, row.catalogId);
  compareCell(row, "mainImage", source.image ? `public${source.image}` : undefined, row.catalogId);
  compareCell(row, "longDescription", detail.longDescription, row.catalogId);
  for (const [column, field] of [["features", "features"], ["variants", "variants"], ["sourceReviews", "reviews"], ["sourceRawSpecs", "specs"]]) {
    const actual = row[column] ? JSON.parse(row[column]) : undefined;
    if (JSON.stringify(actual ?? null) !== JSON.stringify(detail[field] ?? null)) {
      counts.sourceDataDifferences++;
      errors.push(`${row.catalogId}: CSV ${column} differs from source.`);
    }
  }
  const rawSpecs = detail.specs ?? {};
  const splitSourceList = (value: unknown) => typeof value === "string" && value ? value.split(/,\s*/).filter(Boolean) : undefined;
  for (const [column, sourceKey] of [["colors", "Colors"], ["materials", "Materials"]]) {
    const expected = splitSourceList(rawSpecs[sourceKey]);
    const actual = row[column] ? JSON.parse(row[column]) : undefined;
    if (!sameJson(actual ?? null, expected ?? null)) { counts.sourceDataDifferences++; errors.push(`${row.catalogId}: CSV ${column} differs from source specifications.`); }
  }
  const expectedSize = rawSpecs.Size ? sizeObject(rawSpecs.Size) : undefined;
  if (!sameJson(row.size ? JSON.parse(row.size) : undefined, expectedSize)) { counts.sourceDataDifferences++; errors.push(`${row.catalogId}: CSV size differs from source specifications.`); }
  const expectedSizes = typeof rawSpecs.Sizes === "string" && rawSpecs.Sizes ? rawSpecs.Sizes.split(/,\s*/).filter(Boolean).map(sizeObject) : undefined;
  if (!sameJson(row.sizes ? JSON.parse(row.sizes) : undefined, expectedSizes)) { counts.sourceDataDifferences++; errors.push(`${row.catalogId}: CSV sizes differ from source specifications.`); }
  for (const [column, sourceKey] of [["construction", "Construction"], ["design", "Design"], ["designMaterial", "Design Material"], ["groundMaterial", "Ground Material"], ["quality", "Quality"], ["style", "Style"], ["technique", "Technique"], ["datasetSection", "Dataset section"], ["imageGroup", "Image group"], ["imageViews", "Image views"], ["source", "Source"]]) {
    if ((row[column] ?? "") !== (rawSpecs[sourceKey] == null ? "" : String(rawSpecs[sourceKey]))) { counts.sourceDataDifferences++; errors.push(`${row.catalogId}: CSV ${column} differs from source specifications/metadata.`); }
  }
  if (row.galleryImageMetadata) {
    const galleryMetadata = JSON.parse(row.galleryImageMetadata) as Record<string, unknown>[];
    if (galleryMetadata.some((item) => "alt" in item || item.view !== "unknown")) errors.push(`${row.catalogId}: image alt text or view must remain unresolved unless source-provided.`);
  }
  const expectedGallery = (detail.images ?? []).map((image: string) => `public${image}`);
  if (JSON.stringify(row.galleryImages ? JSON.parse(row.galleryImages) : []) !== JSON.stringify(expectedGallery)) {
    counts.sourceDataDifferences++;
    errors.push(`${row.catalogId}: CSV gallery image paths or ordering differ from source.`);
  }
  const sourceImages = [source.image ? `main|public${source.image}` : "", ...expectedGallery.map((image: string) => `gallery|${image}`)].filter(Boolean);
  const mapped = mappedByProduct.get(row.catalogId) ?? new Set<string>();
  if (sourceImages.some((image) => !mapped.has(image))) {
    counts.imageMappingRelationshipFailures++;
    errors.push(`${row.catalogId}: one or more source image relationships are absent from image mapping.`);
  }
  if (row.mainImageAlt) errors.push(`${row.catalogId}: generated main image alt text must be blank.`);
  if (row.featured && !Object.prototype.hasOwnProperty.call(source, "featured")) errors.push(`${row.catalogId}: featured placeholder added despite missing source value.`);
}
const missingFeatured: string[] = [];
const unique = (values: unknown[], label: string, destination: string[] = errors) => {
  const seen = new Set();
  for (const value of values) if (value != null && value !== "") { if (seen.has(value)) destination.push(`Duplicate ${label}: ${value}`); seen.add(value); }
};
unique(docs.map((d) => d._id), "_id"); unique(docs.map((d) => d.catalogId), "catalogId"); unique(docs.map((d) => d.slug?.current), "slug");
const skuGroups = new Map<string, string[]>();
for (const doc of docs) if (doc.sku) skuGroups.set(doc.sku, [...(skuGroups.get(doc.sku) ?? []), doc.catalogId]);
for (const [sku, ids] of skuGroups) if (ids.length > 1) manualReview.push(`Duplicate SKU ${sku} across catalog IDs: ${ids.join(", ")}.`);
for (const p of products) {
  const spec = details[p.id]?.specs ?? {};
  const sourceSizes = [spec.Size, ...(typeof spec.Sizes === "string" ? spec.Sizes.split(/,\s*/) : [])].filter(Boolean);
  for (const value of sourceSizes) if (!/^\s*\d+(?:\.\d+)?\s*(?:x|×)\s*\d+(?:\.\d+)?\s*(?:ft|in|cm|m)\s*$/i.test(value)) manualReview.push(`Size needs dimension review for ${p.id}: ${value}.`);
}
const onlyKeys = (obj: Record<string, unknown>, keys: string[], label: string) => {
  for (const key of Object.keys(obj ?? {})) if (!keys.includes(key) && !key.startsWith("_")) errors.push(`${label}: unsupported field ${key}.`);
};
const sizeKeys = ["_key", "label", "width", "length", "unit"];
for (const [i, d] of docs.entries()) {
  const where = `Document ${i + 1} (${d.catalogId ?? d._id})`;
  onlyKeys(d, ["_id","_type","catalogId","imageGroupId","name","slug","brand","sku","description","longDescription","features","price","priceOnRequest","salePrice","category","categoryId","subcategory","tags","status","featured","stock","stockKnown","variants","specs","importMetadata","rating","reviewCount"], where);
  if (d._type !== "product") errors.push(`${where}: _type must be product.`);
  for (const key of ["_id", "catalogId", "name", "slug", "sku", "category", "status"]) if (!d[key]) errors.push(`${where}: missing required ${key}.`);
  if (String(d._id).startsWith("drafts.")) counts.draftDocuments++;
  if (!allowedCategories.includes(d.category)) errors.push(`${where}: category is not in allowed category list (${d.category}).`);
  if (!["active", "archived", "comingSoon"].includes(d.status)) errors.push(`${where}: invalid store visibility status.`);
  if (d.price != null && (typeof d.price !== "number" || d.price < 0)) errors.push(`${where}: invalid price.`);
  if (d.salePrice != null && (typeof d.salePrice !== "number" || d.salePrice < 0 || (d.price != null && d.salePrice > d.price))) errors.push(`${where}: invalid salePrice.`);
  if (typeof d.priceOnRequest !== "boolean") errors.push(`${where}: priceOnRequest must be boolean.`);
  if (typeof d.featured !== "boolean" && d.featured !== undefined) errors.push(`${where}: featured must be boolean.`);
  if (d.featured === undefined) missingFeatured.push(String(d.catalogId ?? d._id));
  if (d.image === undefined) counts.documentsMissingMainImageFields++;
  if (d.images === undefined) counts.documentsMissingGalleryFields++;
  if (d.image || d.images) errors.push(`${where}: local paths or unresolved image references must not be placed in Sanity image fields.`);
  if (d.specs) {
    onlyKeys(d.specs, ["colors","construction","design","designMaterial","groundMaterial","materials","quality","size","sizes","style","technique"], `${where}.specs`);
    for (const field of ["colors", "materials"]) if (d.specs[field] !== undefined && (!Array.isArray(d.specs[field]) || d.specs[field].some((x: unknown) => typeof x !== "string"))) errors.push(`${where}.specs.${field}: expected an array of strings.`);
    for (const field of ["construction", "design", "designMaterial", "groundMaterial", "quality", "style", "technique"]) if (d.specs[field] !== undefined && typeof d.specs[field] !== "string") errors.push(`${where}.specs.${field}: expected a string.`);
    if (d.specs.size) { onlyKeys(d.specs.size, sizeKeys, `${where}.specs.size`); if (d.specs.size.unit && !["ft","in","cm","m"].includes(d.specs.size.unit)) errors.push(`${where}: invalid size unit.`); }
    for (const size of d.specs.sizes ?? []) { onlyKeys(size, sizeKeys, `${where}.specs.sizes`); if (size.unit && !["ft","in","cm","m"].includes(size.unit)) errors.push(`${where}: invalid available-size unit.`); }
  }
  for (const [j, variant] of (d.variants ?? []).entries()) {
    const label = `${where}.variants[${j}]`;
    onlyKeys(variant, ["_key","id","name","type","value","sku","isAvailable","stock","price","priceAdjustment"], label);
    if (!["size","color"].includes(variant.type)) errors.push(`${label}: invalid type.`);
    if (typeof variant.value !== "string") errors.push(`${label}: value must be a string.`);
    if (variant.stock != null && variant.stock < 0) errors.push(`${label}: stock cannot be negative.`);
    if (variant.price != null && variant.price < 0) errors.push(`${label}: price cannot be negative.`);
  }
  if (d.importMetadata) onlyKeys(d.importMetadata, ["datasetSection","imageGroup","imageViews","source"], `${where}.importMetadata`);
  const csvSource = csvProducts.find((p) => p.catalogId === d.catalogId);
  if (!csvSource) errors.push(`${where}: no matching CSV row.`);
  else {
    if (d.sku !== csvSource.sku) errors.push(`${where}: NDJSON SKU differs from corrected CSV.`);
    const sourceProduct = products.find((p) => p.id === d.catalogId)!;
    const expectedSpecs = Object.fromEntries(Object.entries(specsFor(sourceProduct)).filter(([, value]) => value !== "" && value != null && (!Array.isArray(value) || value.length > 0)));
    const expectedMetadata = Object.fromEntries(Object.entries(importMetadata(sourceProduct)).filter(([, value]) => value !== "" && value != null));
    if (!sameJson(d.specs ?? {}, expectedSpecs)) errors.push(`${where}: specifications differ from the catalog export.`);
    if (!sameJson(d.importMetadata ?? {}, expectedMetadata)) errors.push(`${where}: import metadata differs from the catalog export.`);
    for (const column of ["features", "tags", "variants"] as const) {
      const expected = csvSource[column] ? JSON.parse(csvSource[column]) : undefined;
      if (JSON.stringify(d[column] ?? null) !== JSON.stringify(expected ?? null)) errors.push(`${where}: ${column} was not preserved from CSV.`);
    }
    for (const [field, column] of [["name", "name"], ["brand", "brand"], ["longDescription", "longDescription"], ["imageGroupId", "imageGroupId"], ["description", "description"], ["category", "category"], ["categoryId", "categoryId"], ["subcategory", "subcategory"]]) {
      const expected = csvSource[column] || undefined;
      if (d[field] !== expected) errors.push(`${where}: ${field} was not preserved from CSV.`);
    }
    if (d.slug?.current !== (csvSource.slug || undefined)) errors.push(`${where}: slug was not preserved from CSV.`);
    for (const field of ["price", "salePrice", "stock", "rating", "reviewCount"] as const) {
      const expected = csvSource[field] === "" ? undefined : Number(csvSource[field]);
      if (d[field] !== expected) errors.push(`${where}: ${field} missing/zero value was not preserved correctly.`);
    }
    for (const field of ["priceOnRequest", "stockKnown", "featured"] as const) {
      const raw = csvSource[field];
      const expected = raw === "true" ? true : raw === "false" ? false : undefined;
      if (d[field] !== expected) errors.push(`${where}: ${field} missing/false value was not preserved correctly.`);
    }
  }
}
if (missingFeatured.length) warnings.push(`${missingFeatured.length} products have no source featured value; the property is omitted rather than defaulted.`);
const mappingFile = out("weaventra-image-mapping.csv");
if (!fs.existsSync(mappingFile)) warnings.push("Image mapping CSV is missing; run map-images.ts before preparing final import.");
const unresolvedImageReferences = counts.unresolvedMainImageAssetReferences + counts.unresolvedGalleryAssetReferences;
const result = {
  file: "weaventra-products.ndjson",
  correctedSkus: docs.filter((d) => ["hands-carp-sp-29-a", "hands-carp-sp-29-b"].includes(d.catalogId)).map((d) => ({ catalogId: d.catalogId, sku: d.sku })),
  counts: { ...counts, unresolvedImageReferences },
  errors,
  warnings,
  manualReview,
  structurallyValid: errors.length === 0,
  finalImportReady: errors.length === 0 && manualReview.length === 0 && unresolvedImageReferences === 0,
};
fs.writeFileSync(out("validation-results.json"), JSON.stringify(result, null, 2) + "\n");
console.log(JSON.stringify(result, null, 2));
if (errors.length) process.exitCode = 1;
