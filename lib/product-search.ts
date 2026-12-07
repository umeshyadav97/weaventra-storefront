import type { Product } from "@/types";

/** Matches the product fields shown by the existing global search UI. */
export function matchesProductSearch(product: Product, query: string): boolean {
  const normalizedQuery = query.trim().toLowerCase();
  if (!normalizedQuery) return false;

  return [
    product.name,
    product.sku,
    product.id,
    product.category,
    product.subcategory,
    ...product.tags,
  ].some((value) => value?.toLowerCase().includes(normalizedQuery));
}
