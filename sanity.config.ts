import { defineConfig } from "sanity";
import { structureTool } from "sanity/structure";
import { product, rugSize, productVariant, productSpecs, productImportMetadata } from "./sanity/schema";

export default defineConfig({
  name: "weaventra",
  title: "WEAVENTRA",
  projectId: "dp7oth7d",
  dataset: "production",
  basePath: "/studio",
  plugins: [structureTool()],
  schema: {
    types: [product, rugSize, productVariant, productSpecs, productImportMetadata],
  },
});
