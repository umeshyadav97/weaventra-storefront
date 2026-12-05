import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

export const packageDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const rootDir = path.resolve(packageDir, "..");
export const out = (...parts: string[]) => path.join(packageDir, ...parts);
export const readJson = (relative: string) => JSON.parse(fs.readFileSync(path.join(rootDir, relative), "utf8"));
export const catalog = readJson("data/product-catalog.json") as Record<string, any>[];
export const details = readJson("data/product-details.json") as Record<string, Record<string, any>>;
export const promptImages = readJson("data/weaventra-prompt-images.json") as Record<string, any>[];
export const allowedCategories = ["Dhurrie", "Flatweave", "Hand-knotted", "Hand-tufted", "Handwoven", "Kilim"];
export const isLikelyRug = (p: Record<string, any>) => !String(p.id).startsWith("WV-DATASET-") && !["Homepage hero", "Shop by category", "Style collection", "Room inspiration", "About WEAVENTRA", "Rug-making process"].includes(p.subcategory);
export const products = catalog.filter(isLikelyRug);
export const csv = (rows: unknown[][]) => rows.map((row) => row.map((v) => {
  const s = v == null ? "" : typeof v === "string" ? v : String(v);
  return /[",\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
}).join(",")).join("\r\n") + "\r\n";
export function parseCsv(text: string): Record<string, string>[] {
  const input = text.replace(/^\uFEFF/, ""); const rows: string[][] = [];
  let row: string[] = []; let field = ""; let quoted = false;
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (quoted) {
      if (ch === '"' && input[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"' && field === "") quoted = true;
    else if (ch === ",") { row.push(field); field = ""; }
    else if (ch === "\n") { row.push(field.replace(/\r$/, "")); rows.push(row); row = []; field = ""; }
    else field += ch;
  }
  if (quoted) throw new Error("CSV has an unterminated quoted field.");
  if (field.length || row.length) { row.push(field.replace(/\r$/, "")); rows.push(row); }
  const [headers, ...records] = rows;
  if (!headers?.length || records.some((r) => r.length !== headers.length)) throw new Error("CSV has an inconsistent number of columns.");
  return records.map((r) => Object.fromEntries(headers.map((key, i) => [key, r[i]])));
}
export const jsonCell = (v: unknown) => v == null ? "" : JSON.stringify(v);
export const productMainPath = (p: Record<string, any>) => typeof p.image === "string" && p.image.startsWith("/") ? p.image : "";
export const productGalleryPaths = (p: Record<string, any>) => (details[p.id]?.images ?? []).filter((x: unknown) => typeof x === "string" && x.startsWith("/"));

export function imageFiles(dir = rootDir): string[] {
  const found: string[] = [];
  const ignored = new Set(["node_modules", ".next", ".git", "build", "dist", "coverage", "weaventra-sanity-import"]);
  const exts = new Set([".png", ".jpg", ".jpeg", ".webp", ".avif", ".gif", ".bmp", ".tif", ".tiff", ".ico"]);
  const walk = (current: string) => {
    for (const ent of fs.readdirSync(current, { withFileTypes: true })) {
      if (ent.isDirectory() && ignored.has(ent.name)) continue;
      const full = path.join(current, ent.name);
      if (ent.isDirectory()) walk(full);
      else if (exts.has(path.extname(ent.name).toLowerCase())) found.push(full);
    }
  };
  walk(dir);
  return found.sort((a, b) => a.localeCompare(b));
}

export function dimensions(buffer: Buffer, ext: string): string {
  try {
    if (ext === ".png" && buffer.toString("ascii", 12, 16) === "IHDR") return `${buffer.readUInt32BE(16)}x${buffer.readUInt32BE(20)}`;
    if ([".jpg", ".jpeg", ".tif", ".tiff"].includes(ext)) {
      let i = 2;
      while (i + 9 < buffer.length) {
        if (buffer[i] !== 0xff) { i++; continue; }
        const marker = buffer[i + 1];
        if ([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(marker)) return `${buffer.readUInt16BE(i + 7)}x${buffer.readUInt16BE(i + 5)}`;
        const len = buffer.readUInt16BE(i + 2); if (!len) break; i += 2 + len;
      }
    }
    if (ext === ".gif") return `${buffer.readUInt16LE(6)}x${buffer.readUInt16LE(8)}`;
    if (ext === ".webp") {
      const kind = buffer.toString("ascii", 12, 16);
      if (kind === "VP8X") return `${1 + buffer.readUIntLE(24, 3)}x${1 + buffer.readUIntLE(27, 3)}`;
      if (kind === "VP8 ") return `${buffer.readUInt16LE(26) & 0x3fff}x${buffer.readUInt16LE(28) & 0x3fff}`;
      if (kind === "VP8L") return `${1 + (((buffer[22] & 0x3f) << 8) | buffer[21])}x${1 + (((buffer[23] & 0x0f) << 10) | (buffer[22] >> 6) | ((buffer[24] & 0x3f) << 4))}`;
    }
    if (ext === ".bmp") return `${Math.abs(buffer.readInt32LE(18))}x${Math.abs(buffer.readInt32LE(22))}`;
  } catch {}
  return "unknown";
}

export const sizeObject = (value: unknown) => {
  if (typeof value !== "string") return null;
  const match = value.match(/^\s*(\d+(?:\.\d+)?)\s*(?:x|×)\s*(\d+(?:\.\d+)?)\s*(ft|in|cm|m)\s*$/i);
  return match ? { label: value, width: Number(match[1]), length: Number(match[2]), unit: match[3].toLowerCase() } : { label: value };
};
export const splitList = (value: unknown) => typeof value === "string" && value ? value.split(/,\s*/).filter(Boolean) : [];
export function specsFor(p: Record<string, any>) {
  const source = details[p.id]?.specs ?? {};
  return {
    colors: splitList(source.Colors), construction: source.Construction ?? "", design: source.Design ?? "",
    designMaterial: source["Design Material"] ?? "", groundMaterial: source["Ground Material"] ?? "",
    materials: splitList(source.Materials), quality: source.Quality ?? "", size: sizeObject(source.Size),
    sizes: splitList(source.Sizes).map((value, index) => ({ _key: `size-${index + 1}`, ...sizeObject(value) })).filter(Boolean), style: source.Style ?? "", technique: source.Technique ?? "",
  };
}
export function importMetadata(p: Record<string, any>) {
  const source = details[p.id]?.specs ?? {};
  return {
    datasetSection: source["Dataset section"] ?? "", imageGroup: source["Image group"] ?? "",
    imageViews: source["Image views"] ?? "", source: source.Source ?? "",
  };
}
export const slugValue = (p: Record<string, any>) => p.slug || "";
export function allImageRefs() {
  const refs = new Map<string, { p: Record<string, any>; role: "main" | "gallery"; view: string; reason: string }>();
  for (const p of products) {
    const main = productMainPath(p);
    if (main) refs.set(path.resolve(rootDir, "public", main.slice(1)), { p, role: "main", view: "main", reason: "Exact local path in product-catalog.json image field." });
    for (const image of productGalleryPaths(p)) {
      const full = path.resolve(rootDir, "public", image.slice(1));
      if (!refs.has(full)) refs.set(full, { p, role: "gallery", view: "unknown", reason: "Exact local path in product-details.json images array keyed by catalogId." });
    }
  }
  return refs;
}

export function inventoryRows() {
  const refs = allImageRefs();
  const byHash = new Map<string, string[]>();
  const records = imageFiles().map((full) => {
    const buf = fs.readFileSync(full); const hash = crypto.createHash("sha256").update(buf).digest("hex");
    byHash.set(hash, [...(byHash.get(hash) ?? []), full]);
    const owner = refs.get(full);
    return { full, filename: path.basename(full), relativePath: path.relative(rootDir, full).replaceAll("\\", "/"), fileExtension: path.extname(full).toLowerCase(), fileSize: buf.length, imageDimensions: dimensions(buf, path.extname(full).toLowerCase()), imageHash: hash, mappedCatalogId: owner?.p.id ?? "", mappingStatus: owner ? "mapped" : "unmatched" };
  });
  const dupGroups = new Map<string, string>(); let n = 1;
  for (const files of byHash.values()) if (files.length > 1) dupGroups.set(files[0], `duplicate-${String(n++).padStart(3, "0")}`);
  const groupByPath = new Map<string, string>();
  for (const files of byHash.values()) if (files.length > 1) { const group = dupGroups.get(files[0])!; for (const file of files) groupByPath.set(file, group); }
  return records.map((r) => ({ ...r, duplicateGroup: groupByPath.get(r.full) ?? "" }));
}
