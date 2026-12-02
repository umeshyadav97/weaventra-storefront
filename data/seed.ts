import type {
  Category,
  CartItem,
  Product,
  ProductBundle,
  ProductCatalogRecord,
  ProductDetailsRecord,
  ProductQuestion,
  Review,
  WishlistItem,
} from "@/types"
import catalogData from "./product-catalog.json"
import detailData from "./product-details.json"

export function getEstimatedDelivery(): string {
  const now = new Date()
  const start = new Date(now.getTime() + 4 * 86400000)
  const end = new Date(now.getTime() + 7 * 86400000)
  const format = (date: Date) => date.toLocaleDateString("en-US", { month: "short", day: "numeric" })
  return `${format(start)} – ${format(end)}`
}

const catalogRecords = catalogData as ProductCatalogRecord[]
const productDetailsById = detailData as Record<string, ProductDetailsRecord>

// Join the two editable JSON sources by stable product ID. The detail JSON's
// `images` array contains extra views; `image` remains the single main image.
export const products: Product[] = catalogRecords.map((catalogRecord) => {
  const details = productDetailsById[catalogRecord.id]
  if (!details) {
    throw new Error(`Missing product detail data for product ID "${catalogRecord.id}".`)
  }

  return {
    ...catalogRecord,
    longDescription: details.longDescription,
    features: details.features,
    images: [catalogRecord.image, ...details.images],
    variants: details.variants,
    specs: details.specs,
  }
})

export const catalogueProducts = products

const categoryDetails = [
  { name: "Hand-knotted", slug: "hand-knotted", description: "Rugs made by tying individual knots by hand." },
  { name: "Hand-tufted", slug: "hand-tufted", description: "Rugs created by tufting yarn into a stretched foundation." },
  { name: "Handwoven", slug: "handwoven", description: "Rugs woven by hand on a loom." },
  { name: "Dhurrie", slug: "dhurrie", description: "Flat, reversible rugs woven for everyday use." },
  { name: "Flatweave", slug: "flatweave", description: "Low-profile rugs woven without a pile." },
  { name: "Kilim", slug: "kilim", description: "Patterned flatwoven rugs with traditional character." },
]

export const categories: Category[] = categoryDetails.flatMap((category, index) => {
  const categoryProducts = catalogueProducts.filter(
    (product) => product.category.toLowerCase() === category.name.toLowerCase(),
  )
  if (categoryProducts.length === 0) return []

  const subcategories = [...new Set(
    categoryProducts
      .map((product) => product.subcategory)
      .filter((subcategory): subcategory is string => Boolean(subcategory))
      .filter((subcategory) => subcategory.toLowerCase() !== category.name.toLowerCase()),
  )]

  return [{
    id: `rug-category-${index + 1}`,
    ...category,
    image: categoryProducts[0].image,
    subcategories: subcategories.map((name) => ({
      name,
      slug: name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
    })),
  }]
})

export const storeNavItems = categories.map((category) => ({
  title: category.name,
  href: `/products?type=${category.slug}`,
}))

export const cartItems: CartItem[] = []
export const savedForLaterItems: CartItem[] = []
export const wishlistItems: WishlistItem[] = []
export const productBundles: ProductBundle[] = []
export const reviews: Review[] = Object.entries(productDetailsById).flatMap(
  ([productId, details]) => (details.reviews ?? []).map((review) => ({ ...review, productId })),
)
export const productQuestions: ProductQuestion[] = []
