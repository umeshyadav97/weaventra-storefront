import { defineField, defineType } from "sanity";

const categoryOptions = [
  "Dhurrie",
  "Flatweave",
  "Hand-knotted",
  "Hand-tufted",
  "Handwoven",
  "Kilim",
];

export const rugSize = defineType({
  name: "rugSize",
  title: "Rug size",
  type: "object",
  fields: [
    defineField({ name: "label", title: "Display label", type: "string", description: "For example: 8 x 10 ft." }),
    defineField({ name: "width", title: "Width", type: "number", validation: (Rule) => Rule.min(0) }),
    defineField({ name: "length", title: "Length", type: "number", validation: (Rule) => Rule.min(0) }),
    defineField({ name: "unit", title: "Unit", type: "string", options: { list: ["ft", "in", "cm", "m"] } }),
  ],
});

export const productVariant = defineType({
  name: "productVariant",
  title: "Product variant",
  type: "object",
  fields: [
    defineField({ name: "id", title: "Variant ID", type: "string" }),
    defineField({ name: "name", title: "Name", type: "string" }),
    defineField({
      name: "type",
      title: "Type",
      type: "string",
      options: { list: ["size", "color"] },
      validation: (Rule) => Rule.required(),
    }),
    defineField({ name: "value", title: "Value", type: "string", validation: (Rule) => Rule.required() }),
    defineField({ name: "sku", title: "Variant SKU", type: "string" }),
    defineField({ name: "isAvailable", title: "Available for sale", type: "boolean", initialValue: true }),
    defineField({ name: "stock", title: "Stock", type: "number", initialValue: 0, validation: (Rule) => Rule.min(0) }),
    defineField({ name: "price", title: "Variant price", type: "number", validation: (Rule) => Rule.min(0) }),
    defineField({ name: "priceAdjustment", title: "Price adjustment", type: "number", initialValue: 0 }),
  ],
});

export const productSpecs = defineType({
  name: "productSpecs",
  title: "Product specifications",
  type: "object",
  fields: [
    defineField({ name: "colors", title: "Colors", type: "array", of: [{ type: "string" }], options: { layout: "tags" } }),
    defineField({ name: "construction", title: "Construction", type: "string" }),
    defineField({ name: "design", title: "Design", type: "string" }),
    defineField({ name: "designMaterial", title: "Design material", type: "string" }),
    defineField({ name: "groundMaterial", title: "Ground material", type: "string" }),
    defineField({ name: "materials", title: "Materials", type: "array", of: [{ type: "string" }], options: { layout: "tags" } }),
    defineField({ name: "quality", title: "Quality", type: "string" }),
    defineField({ name: "size", title: "Size", type: "rugSize" }),
    defineField({ name: "sizes", title: "Available sizes", type: "array", of: [{ type: "rugSize" }] }),
    defineField({ name: "style", title: "Style", type: "string" }),
    defineField({ name: "technique", title: "Technique", type: "string" }),
  ],
});

export const productImportMetadata = defineType({
  name: "productImportMetadata",
  title: "Import metadata",
  type: "object",
  fields: [
    defineField({ name: "datasetSection", title: "Dataset section", type: "string" }),
    defineField({ name: "imageGroup", title: "Original image group", type: "string" }),
    defineField({ name: "imageViews", title: "Original image views", type: "string" }),
    defineField({ name: "source", title: "Original source", type: "string" }),
  ],
});

export const product = defineType({
  name: "product",
  title: "Product",
  type: "document",
  fields: [
    defineField({
      name: "catalogId",
      title: "Catalog ID",
      description: "Stable ID used to identify this product across catalog and detail data.",
      type: "string",
      validation: (Rule) => Rule.required().custom(async (value, context) => {
        if (!value) return true;
        const documentId = context.document?._id?.replace(/^drafts\./, "");
        if (!documentId) return true;
        const client = context.getClient({ apiVersion: "2025-01-01" });
        const matches = await client.fetch<number>(
          'count(*[_type == "product" && catalogId == $value && !(_id in [$id, $draftId])])',
          { value, id: documentId, draftId: `drafts.${documentId}` },
        );
        return matches === 0 || "Catalog ID must be unique.";
      }),
    }),
    defineField({ name: "imageGroupId", title: "Image group ID", type: "string" }),
    defineField({ name: "name", title: "Product name", type: "string", validation: (Rule) => Rule.required() }),
    defineField({
      name: "slug",
      title: "Slug",
      type: "slug",
      options: { source: "name", maxLength: 96 },
      validation: (Rule) => Rule.required().custom(async (value, context) => {
        if (!value) return true;
        const documentId = context.document?._id?.replace(/^drafts\./, "");
        if (!documentId) return true;
        const client = context.getClient({ apiVersion: "2025-01-01" });
        const matches = await client.fetch<number>(
          'count(*[_type == "product" && slug.current == $value && !(_id in [$id, $draftId])])',
          { value: value.current, id: documentId, draftId: `drafts.${documentId}` },
        );
        return matches === 0 || "Slug must be unique.";
      }),
    }),
    defineField({ name: "brand", title: "Brand", type: "string", initialValue: "WEAVENTRA" }),
    defineField({ name: "description", title: "Short description", type: "text", rows: 3 }),
    defineField({ name: "longDescription", title: "Full description", type: "text", rows: 6 }),
    defineField({ name: "features", title: "Features", type: "array", of: [{ type: "string" }] }),
    defineField({ name: "price", title: "Price", type: "number", validation: (Rule) => Rule.min(0) }),
    defineField({ name: "priceOnRequest", title: "Price on request", type: "boolean", initialValue: false }),
    defineField({
      name: "salePrice",
      title: "Sale price",
      type: "number",
      validation: (Rule) => Rule.min(0).custom((salePrice, context) => {
        const price = context.document?.price;
        return salePrice == null || typeof price !== "number" || salePrice <= price || "Sale price must not exceed the regular price.";
      }),
    }),
    defineField({
      name: "category",
      title: "Category",
      type: "string",
      options: { list: categoryOptions },
      validation: (Rule) => Rule.required(),
    }),
    defineField({ name: "categoryId", title: "Category ID", type: "string" }),
    defineField({ name: "subcategory", title: "Subcategory", type: "string" }),
    defineField({ name: "tags", title: "Tags", type: "array", of: [{ type: "string" }], options: { layout: "tags" } }),
    defineField({ name: "featured", title: "Featured product", type: "boolean", initialValue: false }),
    defineField({
      name: "status",
      title: "Store visibility",
      description: "Store visibility for published products. Sanity draft and published document state is managed separately.",
      type: "string",
      options: { list: [{ title: "Active", value: "active" }, { title: "Archived", value: "archived" }, { title: "Coming soon", value: "comingSoon" }], layout: "radio" },
      initialValue: "active",
      validation: (Rule) => Rule.required().custom((value) => {
        if (value == null) return true;
        return ["active", "archived", "comingSoon"].includes(value) || "Choose active, archived, or coming soon.";
      }),
    }),
    defineField({ name: "stock", title: "Stock", type: "number", initialValue: 0, validation: (Rule) => Rule.min(0) }),
    defineField({ name: "stockKnown", title: "Stock is confirmed", type: "boolean", initialValue: false }),
    defineField({
      name: "sku",
      title: "SKU",
      type: "string",
      validation: (Rule) => Rule.required().custom(async (value, context) => {
        if (!value) return true;
        const documentId = context.document?._id?.replace(/^drafts\./, "");
        if (!documentId) return true;
        const client = context.getClient({ apiVersion: "2025-01-01" });
        const matches = await client.fetch<number>(
          'count(*[_type == "product" && sku == $value && !(_id in [$id, $draftId])])',
          { value, id: documentId, draftId: `drafts.${documentId}` },
        );
        return matches === 0 || "SKU must be unique.";
      }),
    }),
    defineField({ name: "image", title: "Main catalog image", type: "image", options: { hotspot: true }, fields: [
      defineField({ name: "alt", title: "Alternative text", type: "string" }),
    ] }),
    defineField({
      name: "images",
      title: "Product gallery",
      type: "array",
      of: [{
        type: "image",
        options: { hotspot: true },
        fields: [
          defineField({ name: "alt", title: "Alternative text", type: "string" }),
          defineField({
            name: "view",
            title: "Image view",
            type: "string",
            options: { list: ["lifestyle", "main", "close-up", "back", "side", "detail"] },
          }),
        ],
      }],
    }),
    defineField({ name: "variants", title: "Variants", type: "array", of: [{ type: "productVariant" }] }),
    defineField({ name: "specs", title: "Specifications", type: "productSpecs" }),
    defineField({ name: "importMetadata", title: "Import metadata", type: "productImportMetadata" }),
    defineField({ name: "rating", title: "Rating", type: "number", validation: (Rule) => Rule.min(0).max(5) }),
    defineField({ name: "reviewCount", title: "Review count", type: "number", initialValue: 0, validation: (Rule) => Rule.min(0) }),
  ],
  preview: { select: { title: "name", subtitle: "sku", media: "image" } },
});
