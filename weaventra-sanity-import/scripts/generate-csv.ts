import fs from "node:fs";
import { csv, out, parseCsv, sizeObject, readJson } from "./common";

// Corrections are applied to the existing extraction so no catalog is re-read or rebuilt.
const file = out("weaventra-products.csv");
const sourceText = fs.readFileSync(file, "utf8");
const records = parseCsv(sourceText);
const baseline = records.map((row) => ({ ...row }));
const sourceDetails = readJson("data/product-details.json") as Record<string, Record<string, unknown>>;
const expectedCorrections: Record<string, string> = {
  "hands-carp-sp-29-a": "sp 29 A",
  "hands-carp-sp-29-b": "sp 30 B",
};
for (const [catalogId, sku] of Object.entries(expectedCorrections)) {
  const matches = records.filter((row) => row.catalogId === catalogId);
  if (matches.length !== 1) throw new Error(`Expected exactly one CSV row for ${catalogId}; found ${matches.length}.`);
  matches[0].sku = sku;
}
for (const row of records) {
  // No alt text exists in the source; remove earlier generated descriptions.
  row.mainImageAlt = "";
  const sourceSpecs = row.sourceRawSpecs ? JSON.parse(row.sourceRawSpecs) as Record<string, unknown> : {};
  // The earlier extraction used [] as a fallback for absent features; restore absence from source.
  if (!Object.prototype.hasOwnProperty.call(sourceDetails[row.catalogId] ?? {}, "features")) row.features = "";
  row.colors = typeof sourceSpecs.Colors === "string" && sourceSpecs.Colors ? JSON.stringify(sourceSpecs.Colors.split(/,\s*/).filter(Boolean)) : "";
  row.materials = typeof sourceSpecs.Materials === "string" && sourceSpecs.Materials ? JSON.stringify(sourceSpecs.Materials.split(/,\s*/).filter(Boolean)) : "";
  row.sizes = typeof sourceSpecs.Sizes === "string" && sourceSpecs.Sizes
    ? JSON.stringify(sourceSpecs.Sizes.split(/,\s*/).filter(Boolean).map(sizeObject))
    : "";
  if (row.galleryImageMetadata) {
    const gallery = JSON.parse(row.galleryImageMetadata) as Record<string, unknown>[];
    row.galleryImageMetadata = JSON.stringify(gallery.map(({ alt: _generatedAlt, ...rest }) => rest));
  }
}
const allowedChanges = new Set(["sku", "mainImageAlt", "galleryImageMetadata", "colors", "materials", "sizes", "features"]);
for (let i = 0; i < records.length; i++) {
  for (const key of Object.keys(baseline[i])) {
    if (!allowedChanges.has(key) && records[i][key] !== baseline[i][key]) throw new Error(`Unexpected product data change in ${records[i].catalogId}.${key}.`);
  }
}
const headers = Object.keys(records[0] ?? {});
fs.writeFileSync(file, "\uFEFF" + csv([headers, ...records.map((row) => headers.map((key) => row[key] ?? ""))]), "utf8");
console.log(`Updated ${records.length} existing product CSV rows in place; source catalogue was not re-extracted.`);
