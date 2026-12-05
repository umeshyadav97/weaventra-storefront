import { createReadStream } from "node:fs";
import { access, readFile, writeFile, rename } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@sanity/client";
import { createDraftId } from "@sanity/id-utils";
import dotenv from "dotenv";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const repoDir = path.resolve(scriptDir, "../..");
const dataDir = path.resolve(repoDir, "weaventra-sanity-import");
const dryRun = !process.argv.includes("--execute");
const PROJECT_ID = "dp7oth7d";
const DATASET = "production";
const API_VERSION = "2025-01-01";
const productCsv = path.join(dataDir, "weaventra-products.csv");
const mappingCsv = path.join(dataDir, "weaventra-image-mapping.csv");
const inventoryCsv = path.join(dataDir, "weaventra-image-inventory.csv");
const manifestPath = path.join(dataDir, "migration-manifest.json");
const reportPath = path.join(dataDir, "migration-report.json");
const finalNdjsonPath = path.join(dataDir, "weaventra-products.final.ndjson");
const allowedViews = new Set(["lifestyle", "main", "close-up", "back", "side", "detail"]);
const supportedProductFields = new Set([
  "_id", "_type", "catalogId", "imageGroupId", "name", "slug", "brand", "description", "longDescription",
  "features", "price", "priceOnRequest", "salePrice", "category", "categoryId", "subcategory", "tags",
  "featured", "status", "stock", "stockKnown", "sku", "image", "images", "variants", "specs", "importMetadata",
  "rating", "reviewCount",
]);

type Row = Record<string, string>;
type Manifest = { assets: Record<string, { id: string; sha256: string; file: string }>; drafts: Record<string, { draftId: string; digest: string; created: boolean }> };
const errors: string[] = [];
const warnings: string[] = [];
const failedImageUploads: Array<{ file: string; error: string }> = [];
const failedDocumentCreation: Array<{ id: string; error: string }> = [];

function csv(text: string): Row[] {
  const rows: string[][] = [];
  let row: string[] = [], field = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n") { row.push(field.replace(/\r$/, "")); rows.push(row); row = []; field = ""; }
    else field += c;
  }
  if (field || row.length) { row.push(field.replace(/\r$/, "")); rows.push(row); }
  const headers = (rows.shift() ?? []).map((h, i) => i === 0 ? h.replace(/^\uFEFF/, "") : h);
  return rows.filter((r) => r.some(Boolean)).map((r) => Object.fromEntries(headers.map((h, i) => [h, r[i] ?? ""])));
}
const json = <T>(raw: string): T | undefined => raw.trim() ? JSON.parse(raw) as T : undefined;
const value = (raw: string): string | undefined => raw.trim() ? raw : undefined;
const numberValue = (raw: string): number | undefined => raw.trim() === "" ? undefined : Number(raw);
const boolValue = (raw: string): boolean | undefined => raw.trim() === "" ? undefined : raw.trim().toLowerCase() === "true";
function put(target: Record<string, unknown>, key: string, val: unknown) { if (val !== undefined) target[key] = val; }
function stable(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stable).join(",")}]`;
  if (value && typeof value === "object") return `{${Object.entries(value as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `${JSON.stringify(k)}:${stable(v)}`).join(",")}}`;
  return JSON.stringify(value);
}
function toSize(raw: string): Record<string, unknown> | undefined {
  const v = json<Record<string, unknown>>(raw);
  if (!v) return undefined;
  const out: Record<string, unknown> = {};
  put(out, "label", v.label);
  put(out, "width", v.width);
  put(out, "length", v.length);
  put(out, "unit", v.unit);
  return Object.keys(out).length ? out : undefined;
}
function makeProduct(r: Row, image: Record<string, unknown>, gallery: Record<string, unknown>[]) {
  const d: Record<string, unknown> = { _id: `weaventra-product-${r.catalogId}`, _type: "product" };
  for (const key of ["catalogId", "imageGroupId", "name", "brand", "description", "longDescription", "category", "categoryId", "subcategory", "status", "sku"])
    put(d, key, value(r[key] ?? ""));
  put(d, "slug", value(r.slug ?? "") ? { current: r.slug } : undefined);
  for (const key of ["features", "tags"]) put(d, key, json(r[key] ?? ""));
  for (const key of ["price", "salePrice", "stock", "rating", "reviewCount"]) put(d, key, numberValue(r[key] ?? ""));
  for (const key of ["priceOnRequest", "stockKnown", "featured"]) put(d, key, boolValue(r[key] ?? ""));
  if (image._type) d.image = image;
  if (gallery.length) d.images = gallery;
  const variants = json<Array<Record<string, unknown>>>(r.variants ?? "");
  if (variants?.length) d.variants = variants.map((x) => Object.fromEntries(Object.entries(x).filter(([, v]) => v !== "" && v !== null)));
  const specs: Record<string, unknown> = {};
  for (const [col, dest] of [["colors", "colors"], ["construction", "construction"], ["design", "design"], ["designMaterial", "designMaterial"], ["groundMaterial", "groundMaterial"], ["materials", "materials"], ["quality", "quality"], ["style", "style"], ["technique", "technique"]]) {
    const raw = r[col] ?? "";
    put(specs, dest, col === "colors" || col === "materials" ? json(raw) : value(raw));
  }
  put(specs, "size", toSize(r.size ?? ""));
  put(specs, "sizes", json(r.sizes ?? ""));
  if (Object.keys(specs).length) d.specs = specs;
  const metadata: Record<string, unknown> = {};
  for (const [col, dest] of [["datasetSection", "datasetSection"], ["imageGroup", "imageGroup"], ["imageViews", "imageViews"], ["source", "source"]]) put(metadata, dest, value(r[col] ?? ""));
  if (Object.keys(metadata).length) d.importMetadata = metadata;
  const unsupported = Object.keys(r).filter((k) => ![...supportedProductFields, "slug", "mainImage", "mainImageAlt", "galleryImages", "galleryImageMetadata", "colors", "construction", "design", "designMaterial", "groundMaterial", "materials", "quality", "size", "sizes", "style", "technique", "datasetSection", "imageGroup", "imageViews", "createdAt", "sourceRawSpecs", "sourceReviews"].includes(k));
  if (unsupported.length) warnings.push(`Unsupported CSV fields on ${r.catalogId}: ${unsupported.join(", ")}`);
  return d;
}
async function exists(p: string) { try { await access(p); return true; } catch { return false; } }
async function writeJsonAtomic(file: string, data: unknown) {
  const tmp = `${file}.tmp`;
  await writeFile(tmp, `${JSON.stringify(data, null, 2)}\n`, "utf8");
  await rename(tmp, file);
}
function redact(error: unknown, token?: string) {
  let s = error instanceof Error ? error.message : String(error);
  if (token) s = s.split(token).join("[REDACTED]");
  return s;
}

async function main() {
  dotenv.config({ path: path.join(repoDir, ".env"), quiet: true });
  const report: Record<string, unknown> = {
    mode: dryRun ? "dry-run" : "execute", projectId: PROJECT_ID, dataset: DATASET, apiVersion: API_VERSION,
    plannedProducts: 0, plannedMappedImages: 0, uploadedAssets: 0, createdDrafts: 0, verifiedDrafts: 0,
    verifiedImageReferences: 0, unmatchedImagesExcluded: 0, requiredAltTextBlockers: [], errors, warnings,
    sourceOnlyColumnsRetainedInCsv: ["createdAt", "sourceRawSpecs", "sourceReviews"],
    conflictingIds: "not checked during dry run",
    failedImageUploads, failedDocumentCreation,
  };
  let products: Row[] = [], mappings: Row[] = [], inventory: Row[] = [];
  for (const f of [productCsv, mappingCsv, inventoryCsv]) if (!(await exists(f))) errors.push(`Required input file missing: ${path.basename(f)}`);
  if (!errors.length) {
    products = csv(await readFile(productCsv, "utf8"));
    mappings = csv(await readFile(mappingCsv, "utf8"));
    inventory = csv(await readFile(inventoryCsv, "utf8"));
  }
  const productIds = products.map((p) => p.catalogId);
  const duplicateIds = productIds.filter((id, i) => !id || productIds.indexOf(id) !== i);
  const skus = products.map((p) => p.sku.trim());
  const duplicateSkus = skus.filter((sku, i) => sku && skus.indexOf(sku) !== i);
  if (products.length !== 37) errors.push(`Expected 37 product rows; found ${products.length}.`);
  if (duplicateIds.length) errors.push(`Missing or duplicate catalog IDs: ${[...new Set(duplicateIds)].join(", ")}`);
  if (duplicateSkus.length) errors.push(`Duplicate SKUs: ${[...new Set(duplicateSkus)].join(", ")}`);
  for (const [id, sku] of [["hands-carp-sp-29-a", "sp 29 A"], ["hands-carp-sp-29-b", "sp 30 B"]]) {
    if (products.find((p) => p.catalogId === id)?.sku !== sku) errors.push(`Corrected SKU mismatch for ${id}; expected exactly "${sku}".`);
  }
  const mapped = mappings.filter((m) => ["main", "gallery"].includes(m.imageRole));
  const unmatched = mappings.filter((m) => m.imageRole === "unmatched").length;
  report.plannedProducts = products.length;
  report.plannedMappedImages = mapped.length;
  report.unmatchedImagesExcluded = unmatched;
  if (mapped.length !== 61) errors.push(`Expected 61 mapped product images; found ${mapped.length}.`);
  const byProduct = new Map<string, Row[]>();
  for (const m of mapped) {
    if (!productIds.includes(m.catalogId)) errors.push(`Mapped image references unknown product ${m.catalogId}: ${m.filename}`);
    const p = path.resolve(repoDir, m.relativePath);
    if (!(await exists(p))) errors.push(`Mapped image file missing: ${m.relativePath}`);
    byProduct.set(m.catalogId, [...(byProduct.get(m.catalogId) ?? []), m]);
  }
  const altBlockers: string[] = [];
  report.requiredAltTextBlockers = altBlockers;
  const runnerReviews = products.filter((p) => ["WV-RUG-004", "WV-RUG-008", "WV-RUG-013"].includes(p.catalogId) && p.sizes?.includes('"label":"runner"'));
  if (runnerReviews.length) warnings.push(`Preserving runner labels without dimensions: ${runnerReviews.map((p) => p.catalogId).join(", ")}`);
  const allFiles = inventory.length;
  if (allFiles !== 92) warnings.push(`Inventory has ${allFiles} rows rather than the reported 92 local images.`);
  let manifest: Manifest = { assets: {}, drafts: {} };
  if (await exists(manifestPath)) {
    try { manifest = JSON.parse(await readFile(manifestPath, "utf8")) as Manifest; }
    catch { errors.push("Migration manifest exists but is invalid JSON; fix or move it before continuing."); }
  }
  const token = process.env.SANITY_API_WRITE_TOKEN;
  if (!dryRun && !token) errors.push("SANITY_API_WRITE_TOKEN is missing. Create a project token with write access in sanity.io/manage → project → Settings → API → Tokens and put SANITY_API_WRITE_TOKEN=... in the ignored .env.sanity-migration file.");
  if (errors.length || dryRun) {
    report.status = errors.length ? "blocked" : "dry-run-ready";
    report.remoteChecks = "not performed";
    report.message = dryRun ? "Dry run performs no Sanity reads or writes." : undefined;
    await writeJsonAtomic(reportPath, report);
    console.log(JSON.stringify({ status: report.status, report: path.relative(repoDir, reportPath), plannedProducts: products.length, mappedImages: mapped.length, unmatchedExcluded: unmatched, blockers: errors, warnings }, null, 2));
    if (errors.length && !dryRun) process.exitCode = 1;
    return;
  }

  const client = createClient({ projectId: PROJECT_ID, dataset: DATASET, apiVersion: API_VERSION, token, useCdn: false });
  // Preflight every published and draft ID before any asset upload.
  const docs = products.map((p) => ({ publishedId: `weaventra-product-${p.catalogId}`, draftId: createDraftId(`weaventra-product-${p.catalogId}`), catalogId: p.catalogId }));
  const occupied = await client.fetch<Array<{ _id: string }>>('*[_id in $ids]{_id}', { ids: docs.flatMap((d) => [d.publishedId, d.draftId]) });
  const publishedIds = new Set(docs.map((d) => d.publishedId));
  const draftOwners = new Map(Object.entries(manifest.drafts).map(([id, entry]) => [entry.draftId, { id, entry }]));
  const conflicts = occupied.filter((d) => publishedIds.has(d._id) || (d._id.startsWith("drafts.") && !draftOwners.has(d._id)));
  if (conflicts.length) {
    errors.push(`Document ID conflicts; no assets or documents written: ${conflicts.map((d) => d._id).join(", ")}`);
    report.status = "blocked"; report.conflicts = conflicts.map((d) => d._id); await writeJsonAtomic(reportPath, report); process.exitCode = 1; return;
  }
  const imageRefs = new Map<string, string>();
  for (const m of mapped) {
    const file = path.resolve(repoDir, m.relativePath);
    const hash = createHash("sha256").update(await readFile(file)).digest("hex");
    if (imageRefs.has(hash)) continue;
    const saved = manifest.assets[hash];
    if (saved) { imageRefs.set(hash, saved.id); continue; }
    try {
      const asset = await client.assets.upload("image", createReadStream(file), { filename: path.basename(file) });
      imageRefs.set(hash, asset._id);
      manifest.assets[hash] = { id: asset._id, sha256: hash, file: path.relative(repoDir, file) };
      report.uploadedAssets = Number(report.uploadedAssets) + 1;
      await writeJsonAtomic(manifestPath, manifest);
    } catch (e) { failedImageUploads.push({ file: m.relativePath, error: redact(e, token) }); await writeJsonAtomic(reportPath, report); }
  }
  if (failedImageUploads.length) { report.status = "partial-image-upload-failure"; await writeJsonAtomic(reportPath, report); process.exitCode = 1; return; }

  const docsForWrite: Record<string, unknown>[] = [];
  for (const p of products) {
    const links = byProduct.get(p.catalogId) ?? [];
    const main = links.find((m) => m.imageRole === "main");
    if (!main) { errors.push(`No main image mapping for ${p.catalogId}`); continue; }
    const makeImage = async (m: Row, key?: string) => {
      const hash = createHash("sha256").update(await readFile(path.resolve(repoDir, m.relativePath))).digest("hex");
      const image: Record<string, unknown> = { _type: "image", asset: { _type: "reference", _ref: imageRefs.get(hash) } };
      if (typeof m.altText === "string" && m.altText.trim() !== "") image.alt = m.altText;
      if (key) image._key = key;
      if (m.imageRole === "gallery" && allowedViews.has(m.imageView)) image.view = m.imageView;
      return image;
    };
    const galleryLinks = links.filter((m) => m.imageRole === "gallery");
    const gallery = await Promise.all(galleryLinks.map((m, i) => makeImage(m, `gallery-${i + 1}`)));
    const doc = makeProduct(p, await makeImage(main), gallery);
    const unknown = Object.keys(doc).filter((k) => !supportedProductFields.has(k));
    if (unknown.length) errors.push(`${p.catalogId} contains fields unsupported by schema: ${unknown.join(", ")}`);
    docsForWrite.push(doc);
  }
  if (errors.length || docsForWrite.length !== 37) { report.status = "blocked"; await writeJsonAtomic(reportPath, report); process.exitCode = 1; return; }
  await writeFile(finalNdjsonPath, `${docsForWrite.map((d) => JSON.stringify(d)).join("\n")}\n`, "utf8");

  // Existing drafts are resumable only when both their manifest ownership and content match.
  const verifiedExistingDrafts = new Set<string>();
  const draftConflicts: string[] = [];
  for (const d of docsForWrite) {
    const id = String(d._id), draftId = createDraftId(id);
    if (!occupied.some((item) => item._id === draftId)) continue;
    const digest = createHash("sha256").update(JSON.stringify(d)).digest("hex");
    const owner = draftOwners.get(draftId);
    if (!owner || owner.id !== id || owner.entry.digest !== digest) {
      draftConflicts.push(draftId);
      continue;
    }
    const existing = await client.fetch<Record<string, unknown> | null>("*[_id == $id][0]", { id: draftId });
    const projected = existing && Object.fromEntries(Object.keys(d).map((key) => [key, existing[key]]));
    if (!projected || stable(projected) !== stable(d)) draftConflicts.push(draftId);
    else verifiedExistingDrafts.add(draftId);
  }
  if (draftConflicts.length) {
    errors.push(`Existing drafts cannot be verified as migration-owned with matching content: ${draftConflicts.join(", ")}`);
    report.status = "blocked"; report.conflicts = draftConflicts;
    await writeJsonAtomic(reportPath, report); process.exitCode = 1; return;
  }

  for (const d of docsForWrite) {
    const id = String(d._id), draftId = createDraftId(id), digest = createHash("sha256").update(JSON.stringify(d)).digest("hex");
    const prior = manifest.drafts[id];
    if (verifiedExistingDrafts.has(draftId)) {
      manifest.drafts[id].created = true;
      await writeJsonAtomic(manifestPath, manifest);
      continue;
    }
    try {
      manifest.drafts[id] = { draftId, digest, created: false };
      await writeJsonAtomic(manifestPath, manifest);
      await client.action({ actionType: "sanity.action.document.create", publishedId: id, attributes: { ...d, _id: draftId, _type: "product" } as { _id: string; _type: string } & Record<string, unknown>, ifExists: "fail" });
      manifest.drafts[id].created = true;
      await writeJsonAtomic(manifestPath, manifest);
      report.createdDrafts = Number(report.createdDrafts) + 1;
    } catch (e) {
      failedDocumentCreation.push({ id, error: redact(e, token) });
      await writeJsonAtomic(reportPath, report);
      break;
    }
  }
  if (failedDocumentCreation.length) { report.status = "partial-document-creation-failure"; await writeJsonAtomic(reportPath, report); process.exitCode = 1; return; }
  const verified = await client.fetch<Array<{ _id: string; image?: { asset?: { _ref?: string } }; images?: Array<{ asset?: { _ref?: string } }> }>>('*[_id in $ids]{_id,image,images}', { ids: docs.map((d) => d.draftId) });
  const refCount = verified.reduce((n, d) => n + (d.image?.asset?._ref ? 1 : 0) + (d.images ?? []).filter((i) => i.asset?._ref).length, 0);
  report.verifiedDrafts = verified.length;
  report.verifiedImageReferences = refCount;
  report.status = verified.length === 37 && refCount === 61 ? "success" : "verification-failed";
  if (report.status !== "success") process.exitCode = 1;
  await writeJsonAtomic(reportPath, report);
  console.log(JSON.stringify({ status: report.status, report: path.relative(repoDir, reportPath), verifiedDrafts: verified.length, verifiedImageReferences: refCount }, null, 2));
}

main().catch(async (error) => {
  errors.push(redact(error, process.env.SANITY_API_WRITE_TOKEN));
  try { await writeJsonAtomic(reportPath, { status: "fatal-error", errors, failedImageUploads, failedDocumentCreation }); } catch { /* report path unavailable */ }
  console.error(`Migration stopped: ${errors[errors.length - 1]}`);
  process.exitCode = 1;
});
