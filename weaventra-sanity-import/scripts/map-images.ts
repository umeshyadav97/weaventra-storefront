import fs from "node:fs";
import { csv, out, parseCsv } from "./common";

// Keep the existing image ownership and ordering intact; source data has no alt text.
const file = out("weaventra-image-mapping.csv");
const records = parseCsv(fs.readFileSync(file, "utf8"));
for (const row of records) row.altText = "";
const headers = Object.keys(records[0] ?? {});
fs.writeFileSync(file, "\uFEFF" + csv([headers, ...records.map((row) => headers.map((key) => row[key] ?? ""))]), "utf8");
console.log(`Preserved ${records.length} existing image relationships and removed generated alt text.`);
