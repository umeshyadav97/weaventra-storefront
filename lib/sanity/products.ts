import { sanityClient } from "@/lib/sanity/client";
import { publishedActiveProductsQuery } from "@/lib/sanity/queries";
import type { Product, ProductVariant } from "@/types";

export const SANITY_PRODUCTS_CACHE_TAG = "sanity-products";

export interface SanityProductImage {
  _key?: string;
  url?: string;
  alt?: string;
  view?: string;
}

export interface SanityProductRecord {
  _id: string;
  _createdAt?: string;
  catalogId?: string;
  imageGroupId?: string;
  name?: string;
  brand?: string;
  sku?: string;
  slug?: string;
  description?: string;
  longDescription?: string;
  features?: string[];
  category?: string;
  categoryId?: string;
  subcategory?: string;
  tags?: string[];
  status?: string;
  mainImage?: { url?: string; alt?: string };
  galleryImages?: SanityProductImage[];
  specs?: Record<string, unknown>;
  variants?: Array<Record<string, unknown>>;
  price?: number;
  priceOnRequest?: boolean;
  salePrice?: number;
  stock?: number;
  stockKnown?: boolean;
  rating?: number;
  reviewCount?: number;
}

export async function getPublishedActiveProducts(): Promise<SanityProductRecord[]> {
  return sanityClient.withConfig({ useCdn: false }).fetch<SanityProductRecord[]>(
    publishedActiveProductsQuery,
    {},
    {
      cache: "force-cache",
      next: { tags: [SANITY_PRODUCTS_CACHE_TAG] },
    },
  );
}

function formatSpecValue(value: unknown): string | undefined {
  if (typeof value === "string" || typeof value === "number") return String(value);
  if (Array.isArray(value)) {
    const values = value.map(formatSpecValue).filter((item): item is string => Boolean(item));
    return values.length ? values.join(", ") : undefined;
  }
  if (value && typeof value === "object") {
    const size = value as { label?: unknown; width?: unknown; length?: unknown; unit?: unknown };
    if (typeof size.label === "string") return size.label;
    if (size.width != null && size.length != null) {
      return `${size.width} × ${size.length}${typeof size.unit === "string" ? ` ${size.unit}` : ""}`;
    }
  }
  return undefined;
}

function facetValues(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const values = value.map(formatSpecValue).filter((item): item is string => Boolean(item));
  return values.length ? values : undefined;
}

function toProductVariant(value: Record<string, unknown>, index: number): ProductVariant | undefined {
  if (
    (value.type !== "size" && value.type !== "color") ||
    typeof value.value !== "string" ||
    typeof value.stock !== "number" ||
    typeof value.priceAdjustment !== "number"
  ) return;
  return {
    id: typeof value.id === "string" ? value.id : `${value.type}-${index}`,
    name: typeof value.name === "string" ? value.name : value.value,
    type: value.type,
    value: value.value,
    stock: value.stock,
    priceAdjustment: value.priceAdjustment,
  };
}

/** Map published Sanity records into the storefront's existing Product shape. */
export function toStorefrontProduct(source: SanityProductRecord): Product | null {
  const mainImage = source.mainImage?.url;
  if (
    !source.catalogId || !source.name || !source.slug || !source.description ||
    !source.category || !source.brand || typeof source.price !== "number" ||
    typeof source.stock !== "number" || typeof source.rating !== "number" ||
    typeof source.reviewCount !== "number" || !source.sku || !mainImage
  ) return null;

  const gallery = (source.galleryImages ?? []).flatMap((image) => image.url ? [image.url] : []);
  const specs = Object.fromEntries(
    Object.entries(source.specs ?? {}).flatMap(([key, value]) => {
      const formatted = formatSpecValue(value);
      return formatted === undefined ? [] : [[key, formatted]];
    }),
  );
  const variants = (source.variants ?? [])
    .map(toProductVariant)
    .filter((variant): variant is ProductVariant => variant !== undefined);

  return {
    id: source.catalogId,
    ...(source.imageGroupId ? { imageGroupId: source.imageGroupId } : {}),
    name: source.name,
    slug: source.slug,
    description: source.description,
    brand: source.brand,
    ...(source.longDescription ? { longDescription: source.longDescription } : {}),
    ...(source.features ? { features: source.features } : {}),
    price: source.price,
    ...(typeof source.priceOnRequest === "boolean" ? { priceOnRequest: source.priceOnRequest } : {}),
    ...(typeof source.salePrice === "number" ? { salePrice: source.salePrice } : {}),
    category: source.category,
    ...(source.subcategory ? { subcategory: source.subcategory } : {}),
    tags: source.tags ?? [],
    status: "active",
    stock: source.stock,
    sku: source.sku,
    image: mainImage,
    images: [mainImage, ...gallery],
    variants,
    specs,
    ...(facetValues(source.specs?.sizes) ? { filterSizes: facetValues(source.specs?.sizes) } : {}),
    ...(facetValues(source.specs?.colors) ? { filterColours: facetValues(source.specs?.colors) } : {}),
    rating: source.rating,
    reviewCount: source.reviewCount,
    ...(source._createdAt ? { createdAt: source._createdAt } : {}),
  };
}

export async function getStorefrontProducts(): Promise<Product[]> {
  const sourceProducts = await getPublishedActiveProducts();
  return sourceProducts.flatMap((product) => {
    const mapped = toStorefrontProduct(product);
    return mapped ? [mapped] : [];
  });
}
