import path from "node:path";
import { fileURLToPath } from "node:url";
import { readFile } from "node:fs/promises";
import { createClient, type PublishAction } from "@sanity/client";
import dotenv from "dotenv";

const repoDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const PROJECT_ID = "dp7oth7d";
const DATASET = "production";
const API_VERSION = "2025-01-01";
const sourceProductListPath = path.join(repoDir, "weaventra-sanity-import", "weaventra-products.csv");
const EXPECTED_PUBLISHED_CATALOG_ID = "WV-UPLOAD-010";
const EXPECTED_IMPORTED_PRODUCTS = 37;
const EXPECTED_DRAFTS = 36;
const isExecute = process.argv.includes("--execute");
const hasDryRun = process.argv.includes("--dry-run");

interface ProductDoc {
  _id: string;
  _rev: string;
  _type: "product";
  catalogId: string;
  name?: string;
}

const draftsQuery = `*[_type == "product" && _id in path("drafts.**") && catalogId in $catalogIds] | order(catalogId asc) {
  _id, _rev, _type, catalogId, name
}`;
const publishedQuery = `*[_type == "product" && catalogId in $catalogIds] | order(catalogId asc) {
  _id, _rev, _type, catalogId, name
}`;

function parseCsv(text: string): Array<Record<string, string>> {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (char === '"') quoted = false;
      else field += char;
    } else if (char === '"') quoted = true;
    else if (char === ",") { row.push(field); field = ""; }
    else if (char === "\n") { row.push(field.replace(/\r$/, "")); rows.push(row); row = []; field = ""; }
    else field += char;
  }
  if (field || row.length) { row.push(field.replace(/\r$/, "")); rows.push(row); }
  const headers = (rows.shift() ?? []).map((header, index) => index === 0 ? header.replace(/^\uFEFF/, "") : header);
  return rows.filter((values) => values.some(Boolean)).map((values) =>
    Object.fromEntries(headers.map((header, index) => [header, values[index] ?? ""])),
  );
}

function safeError(error: unknown, token: string) {
  const message = error instanceof Error ? error.message : String(error);
  return token ? message.split(token).join("[REDACTED]") : message;
}

function listRows(docs: ProductDoc[]) {
  return docs.map(({ _id, catalogId, name }) => ({ documentId: _id, catalogId, name: name ?? "(name missing)" }));
}

async function main() {
  if (isExecute && hasDryRun) throw new Error("Choose either --dry-run or --execute, not both.");
  for (const arg of process.argv.slice(2)) {
    if (arg !== "--execute" && arg !== "--dry-run") throw new Error(`Unknown argument: ${arg}`);
  }

  dotenv.config({ path: path.join(repoDir, ".env"), quiet: true });
  const sourceRows = parseCsv(await readFile(sourceProductListPath, "utf8"));
  const sourceCatalogIds = sourceRows.map((row) => row.catalogId?.trim()).filter((id): id is string => Boolean(id));
  const sourceCatalogIdSet = new Set(sourceCatalogIds);
  if (
    sourceRows.length !== EXPECTED_IMPORTED_PRODUCTS ||
    sourceCatalogIds.length !== EXPECTED_IMPORTED_PRODUCTS ||
    sourceCatalogIdSet.size !== EXPECTED_IMPORTED_PRODUCTS ||
    !sourceCatalogIdSet.has(EXPECTED_PUBLISHED_CATALOG_ID)
  ) {
    throw new Error(`The source product list must contain exactly ${EXPECTED_IMPORTED_PRODUCTS} unique catalog IDs, including ${EXPECTED_PUBLISHED_CATALOG_ID}.`);
  }
  const token = process.env.SANITY_API_WRITE_TOKEN;
  if (!token || token === "your_private_write_token") {
    throw new Error("SANITY_API_WRITE_TOKEN is missing or still has its placeholder value in the repository-root .env. Add a private Sanity token with read and write permission; the token value is never logged.");
  }

  const readClient = createClient({
    projectId: PROJECT_ID,
    dataset: DATASET,
    apiVersion: API_VERSION,
    token,
    perspective: "raw",
    useCdn: false,
  });
  const publishedClient = readClient.withConfig({ perspective: "published", useCdn: false });
  const [drafts, published] = await Promise.all([
    readClient.fetch<ProductDoc[]>(draftsQuery, { catalogIds: sourceCatalogIds }),
    publishedClient.fetch<ProductDoc[]>(publishedQuery, { catalogIds: sourceCatalogIds }),
  ]);

  const allCatalogIds = [...published, ...drafts].map((doc) => doc.catalogId);
  const duplicateCatalogIds = allCatalogIds.filter((id, i) => allCatalogIds.indexOf(id) !== i);
  const expectedPublished = published.length === 1 && published[0].catalogId === EXPECTED_PUBLISHED_CATALOG_ID;
  const validDraftIds = drafts.every((doc) => doc._id === `drafts.weaventra-product-${doc.catalogId}`);
  const allImportedIdsPresent = allCatalogIds.length === EXPECTED_IMPORTED_PRODUCTS &&
    allCatalogIds.every((id) => sourceCatalogIdSet.has(id)) &&
    sourceCatalogIds.every((id) => allCatalogIds.includes(id));
  const safeToPublish =
    published.length === 1 &&
    expectedPublished &&
    drafts.length === EXPECTED_DRAFTS &&
    allImportedIdsPresent &&
    new Set(allCatalogIds).size === allCatalogIds.length &&
    duplicateCatalogIds.length === 0 &&
    validDraftIds &&
    drafts.every((doc) => doc._type === "product" && sourceCatalogIdSet.has(doc.catalogId) && Boolean(doc._rev));

  const result = {
    mode: isExecute ? "execute" : "dry-run",
    projectId: PROJECT_ID,
    dataset: DATASET,
    documentType: "product",
    sourceProductList: path.relative(repoDir, sourceProductListPath),
    sourceProductCount: sourceRows.length,
    publishedExistingCount: published.length,
    publishedExisting: listRows(published),
    draftCount: drafts.length,
    drafts: listRows(drafts),
    expectedDraftCount: EXPECTED_DRAFTS,
    duplicateCatalogIds,
    safeToPublish,
  };

  if (!safeToPublish) {
    console.log(JSON.stringify({ ...result, status: "blocked", reason: "Live documents do not match the exact original import list with one published product plus 36 drafts. No publish action was sent." }, null, 2));
    if (isExecute) process.exitCode = 1;
    return;
  }

  if (!isExecute) {
    console.log(JSON.stringify({ ...result, status: "dry-run-ready", message: "Read-only dry run. No documents were published." }, null, 2));
    return;
  }

  // A final read immediately before the atomic publish protects against stale dry-run state.
  const [currentDrafts, currentPublished] = await Promise.all([
    readClient.fetch<ProductDoc[]>(draftsQuery, { catalogIds: sourceCatalogIds }),
    publishedClient.fetch<ProductDoc[]>(publishedQuery, { catalogIds: sourceCatalogIds }),
  ]);
  const unchanged =
    currentDrafts.length === drafts.length &&
    currentPublished.length === published.length &&
    currentPublished[0]?._id === published[0]?._id &&
    drafts.every((doc) => currentDrafts.some((current) => current._id === doc._id && current._rev === doc._rev));
  if (!unchanged) {
    console.log(JSON.stringify({ ...result, status: "blocked", reason: "Sanity documents changed after preflight; no publish action was sent." }, null, 2));
    process.exitCode = 1;
    return;
  }

  const actions: PublishAction[] = currentDrafts.map((draft) => ({
    actionType: "sanity.action.document.publish",
    publishedId: draft._id.replace(/^drafts\./, ""),
    draftId: draft._id,
    ifDraftRevisionId: draft._rev,
  }));
  const actionResult = await readClient.action(actions);

  const finalPublished = await publishedClient.fetch<ProductDoc[]>(publishedQuery, { catalogIds: sourceCatalogIds });
  const expectedPublishedIds = new Set([
    ...currentPublished.map((doc) => doc._id),
    ...currentDrafts.map((doc) => doc._id.replace(/^drafts\./, "")),
  ]);
  const verified =
    finalPublished.length === EXPECTED_IMPORTED_PRODUCTS &&
    new Set(finalPublished.map((doc) => doc._id)).size === EXPECTED_IMPORTED_PRODUCTS &&
    finalPublished.every((doc) => expectedPublishedIds.has(doc._id)) &&
    finalPublished.every((doc) => sourceCatalogIdSet.has(doc.catalogId));

  console.log(JSON.stringify({
    status: verified ? "published-and-verified" : "publish-verification-failed",
    transactionId: actionResult.transactionId,
    publishedCount: finalPublished.length,
    expectedPublishedCount: EXPECTED_IMPORTED_PRODUCTS,
    publishedProducts: listRows(finalPublished),
  }, null, 2));
  if (!verified) process.exitCode = 1;
}

main().catch((error) => {
  const token = process.env.SANITY_API_WRITE_TOKEN ?? "";
  console.error(`Publish script stopped: ${safeError(error, token)}`);
  process.exitCode = 1;
});
