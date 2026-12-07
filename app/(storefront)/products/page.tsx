import type { Metadata } from "next"
import { ProductsPageClient } from "./products-client"
import { getStorefrontProducts } from "@/lib/sanity/products"

export const metadata: Metadata = { title: "All Products" }

export default async function ProductsPage() {
  try {
    // Sanity is the active Product Catalog source; local data remains available in data/seed.ts for rollback.
    const products = await getStorefrontProducts()
    return <ProductsPageClient products={products} />
  } catch {
    return <ProductsPageClient products={[]} loadFailed />
  }
}
