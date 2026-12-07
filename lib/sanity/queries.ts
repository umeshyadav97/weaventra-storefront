export const publishedActiveProductsQuery = `*[_type == "product" && status == "active"] | order(name asc) {
  _id,
  _createdAt,
  catalogId,
  imageGroupId,
  name,
  brand,
  ...select(defined(slug.current) => {"slug": slug.current}),
  ...select(defined(description) => {description}),
  ...select(defined(longDescription) => {longDescription}),
  ...select(defined(features) => {features}),
  ...select(defined(category) => {category}),
  ...select(defined(categoryId) => {categoryId}),
  ...select(defined(subcategory) => {subcategory}),
  ...select(defined(tags) => {tags}),
  status,
  ...select(defined(price) => {price}),
  ...select(defined(priceOnRequest) => {priceOnRequest}),
  ...select(defined(salePrice) => {salePrice}),
  sku,
  ...select(defined(stock) => {stock}),
  ...select(defined(stockKnown) => {stockKnown}),
  ...select(defined(image.asset->url) => {"mainImage": {
    "url": image.asset->url,
    ...select(defined(image.alt) => {"alt": image.alt})
  }}),
  ...select(defined(images) => {"galleryImages": images[]{
    _key,
    ...select(defined(alt) => {alt}),
    ...select(defined(view) => {view}),
    ...select(defined(asset->url) => {"url": asset->url})
  }}),
  ...select(defined(specs) => {"specs": specs}),
  ...select(defined(variants) => {variants}),
  ...select(defined(rating) => {rating}),
  ...select(defined(reviewCount) => {reviewCount})
}`;
