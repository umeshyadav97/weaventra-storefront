import fs from "node:fs";
import { out, parseCsv } from "./common";

// Build strictly from the reviewed CSV so the corrections and preserved source values carry through.
const products = parseCsv(fs.readFileSync(out("weaventra-products.csv"), "utf8"));
const parseJson = (value: string) => value ? JSON.parse(value) : undefined;
const text = (value: string) => value === "" ? undefined : value;
const number = (value: string) => value === "" ? undefined : Number(value);
const boolean = (value: string) => value === "" ? undefined : value.toLowerCase() === "true" ? true : value.toLowerCase() === "false" ? false : undefined;
const docs = products.map((p) => {
  const id = text(p.catalogId);
  if (!id) throw new Error("Product row is missing catalogId.");
  const sourceStatus = text(p.status);
  const stableId = `weaventra-product-${id.toLowerCase().replace(/[^a-z0-9_-]+/g, "-")}`;
  const sourceSpecs = parseJson(p.sourceRawSpecs) ?? {};
  const specs: Record<string, unknown> = {};
  const specTextFields: Record<string, string> = {
    construction: p.construction,
    design: p.design,
    designMaterial: p.designMaterial,
    groundMaterial: p.groundMaterial,
    quality: p.quality,
    style: p.style,
    technique: p.technique,
  };
  if (sourceSpecs.Colors !== undefined && p.colors) specs.colors = parseJson(p.colors);
  if (sourceSpecs.Materials !== undefined && p.materials) specs.materials = parseJson(p.materials);
  for (const [key, value] of Object.entries(specTextFields)) if (text(value)) specs[key] = value;
  if (text(p.size)) specs.size = parseJson(p.size);
  if (sourceSpecs.Sizes !== undefined && p.sizes) {
    specs.sizes = (parseJson(p.sizes) as Record<string, unknown>[]).map((size, index) => ({ _key: `size-${index + 1}`, ...size }));
  }

  const importMetadata: Record<string, string> = {};
  for (const key of ["datasetSection", "imageGroup", "imageViews", "source"] as const) if (text(p[key])) importMetadata[key] = p[key];

  const rawVariants = parseJson(p.variants);
  const variants = Array.isArray(rawVariants)
    ? rawVariants.map((variant: Record<string, unknown>, index: number) => ({
      _key: typeof variant.id === "string" ? variant.id.replace(/[^a-zA-Z0-9_-]/g, "-") : `variant-${index + 1}`,
      ...variant,
    }))
    : undefined;

  const doc: Record<string, unknown> = {
    _id: sourceStatus === "draft" ? `drafts.${stableId}` : stableId,
    _type: "product",
    catalogId: id,
    imageGroupId: text(p.imageGroupId),
    name: text(p.name),
    slug: text(p.slug) ? { current: p.slug } : undefined,
    brand: text(p.brand),
    sku: text(p.sku),
    description: text(p.description),
    longDescription: text(p.longDescription),
    features: parseJson(p.features),
    price: number(p.price),
    priceOnRequest: boolean(p.priceOnRequest),
    salePrice: number(p.salePrice),
    category: text(p.category),
    categoryId: text(p.categoryId),
    subcategory: text(p.subcategory),
    tags: parseJson(p.tags),
    status: sourceStatus === "archived" || sourceStatus === "comingSoon" ? sourceStatus : "active",
    featured: boolean(p.featured),
    stock: number(p.stock),
    stockKnown: boolean(p.stockKnown),
    variants,
    specs: Object.keys(specs).length ? specs : undefined,
    importMetadata: Object.keys(importMetadata).length ? importMetadata : undefined,
    rating: number(p.rating),
    reviewCount: number(p.reviewCount),
    // No image fields are emitted until uploaded assets can supply valid Sanity asset references.
  };
  for (const [key, value] of Object.entries(doc)) if (value === undefined) delete doc[key];
  return doc;
});
fs.writeFileSync(out("weaventra-products.ndjson"), docs.map((doc) => JSON.stringify(doc)).join("\n") + "\n", "utf8");
console.log(`Generated intermediate NDJSON from ${docs.length} reviewed CSV product rows; missing optional fields were omitted.`);
