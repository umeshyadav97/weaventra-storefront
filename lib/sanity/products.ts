import { sanityClient } from "@/lib/sanity/client";
import { publishedActiveProductsQuery } from "@/lib/sanity/queries";

export interface SanityPreviewImage {
  _key?: string;
  url?: string;
  alt?: string;
  view?: string;
}

export interface SanityPreviewProduct {
  _id: string;
  catalogId?: string;
  name?: string;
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
  galleryImages?: SanityPreviewImage[];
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

export async function getPublishedActiveProducts(): Promise<SanityPreviewProduct[]> {
  return sanityClient.fetch<SanityPreviewProduct[]>(publishedActiveProductsQuery);
}
