"use client";

import { useEffect, useRef } from "react";
import type { SanityPreviewProduct } from "@/lib/sanity/products";

interface SanityIntegrationTestProps {
  products: SanityPreviewProduct[];
  error?: boolean;
}

function missing(value: unknown) {
  return value === undefined || value === null || value === "";
}

function Value({ value }: { value: unknown }) {
  if (missing(value))
    return <span className="italic text-amber-700">Missing in Sanity</span>;
  if (typeof value === "object")
    return (
      <pre className="overflow-x-auto whitespace-pre-wrap">
        {JSON.stringify(value, null, 2)}
      </pre>
    );
  return <span>{String(value)}</span>;
}

export function SanityIntegrationTest({
  products,
  error = false,
}: SanityIntegrationTestProps) {
  const loggedPayload = useRef("");

  useEffect(() => {
    if (process.env.NODE_ENV !== "development") return;
    const payload = JSON.stringify(products);
    if (loggedPayload.current === payload) return;
    loggedPayload.current = payload;

    console.groupCollapsed("[WEAVENTRA SANITY TEST] Published product preview");
    console.info("Fetched product count:", products.length);
    console.table(
      products.map((product) => ({
        documentId: product._id,
        catalogId: product.catalogId,
        name: product.name,
        slug: product.slug,
        mainImageUrl: product.mainImage?.url,
        galleryImageUrls: product.galleryImages
          ?.map((image) => image.url)
          .filter(Boolean)
          .join(" | "),
      })),
    );
    console.log("Fetched product objects:", products);
    console.groupEnd();
  }, [products]);

  console.log("[WEAVENTRA SANITY TEST] Rendered product count:", products);

  return (
    <section
      className="mx-auto my-8 w-full max-w-7xl rounded-xl border border-sky-300 bg-sky-50 p-5 text-slate-900 sm:p-7"
      aria-labelledby="sanity-integration-test-title"
    >
      <h2 id="sanity-integration-test-title" className="text-2xl font-bold">
        Sanity CMS — Integration Test
      </h2>
      {error ? (
        <p className="mt-3 text-sm text-red-700">
          Sanity data could not be fetched. Check the development server output.
        </p>
      ) : (
        <>
          <p className="mt-2 text-sm">
            Published active products fetched:{" "}
            <strong>{products.length}</strong>
          </p>
          <div className="mt-5 grid gap-5 md:grid-cols-2">
            {products.map((product) => (
              <article
                key={product._id}
                className="min-w-0 rounded-lg border border-slate-200 bg-white p-4"
              >
                <h3 className="text-lg font-semibold">
                  <Value value={product.name} />
                </h3>
                <p className="mt-1 text-sm">
                  Catalog ID: <Value value={product.catalogId} />
                </p>
                <p className="mt-1 break-all text-xs text-slate-600">
                  Document ID: {product._id}
                </p>
                <p className="mt-1 text-sm">
                  Slug: <Value value={product.slug} />
                </p>

                <div className="mt-4">
                  <h4 className="font-semibold">Main image</h4>
                  {product.mainImage?.url ? (
                    <img
                      src={product.mainImage.url}
                      alt={product.mainImage.alt ?? ""}
                      className="mt-2 max-h-72 w-full rounded-md bg-slate-100 object-contain"
                    />
                  ) : (
                    <p className="mt-1 text-sm">
                      <Value value={product.mainImage?.url} />
                    </p>
                  )}
                  <p className="mt-1 break-all text-xs text-slate-600">
                    <Value value={product.mainImage?.url} />
                  </p>
                  <p className="text-xs">
                    Alt text: <Value value={product.mainImage?.alt} />
                  </p>
                </div>

                <div className="mt-4">
                  <h4 className="font-semibold">
                    Gallery images (source order)
                  </h4>
                  {missing(product.galleryImages) ? (
                    <p className="text-sm">
                      <Value value={product.galleryImages} />
                    </p>
                  ) : product.galleryImages.length === 0 ? (
                    <p className="text-sm">No gallery images in Sanity.</p>
                  ) : (
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      {product.galleryImages.map((image, index) => (
                        <div
                          key={image._key ?? `${product._id}-gallery-${index}`}
                          className="min-w-0 rounded border p-2"
                        >
                          <p className="text-xs">
                            Image {index + 1}
                            {image.view ? ` · ${image.view}` : ""}
                          </p>
                          {image.url ? (
                            <img
                              src={image.url}
                              alt={image.alt ?? ""}
                              className="mt-1 h-32 w-full rounded bg-slate-100 object-contain"
                            />
                          ) : (
                            <p className="mt-1 text-xs">
                              <Value value={image.url} />
                            </p>
                          )}
                          <p className="mt-1 break-all text-[10px] text-slate-600">
                            <Value value={image.url} />
                          </p>
                          <p className="text-xs">
                            Alt text: <Value value={image.alt} />
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <dl className="mt-4 grid gap-2 text-sm">
                  <div>
                    <dt className="font-semibold">Description</dt>
                    <dd>
                      <Value value={product.description} />
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold">Long description</dt>
                    <dd>
                      <Value value={product.longDescription} />
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold">Category</dt>
                    <dd>
                      <Value value={product.category} />
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold">Subcategory</dt>
                    <dd>
                      <Value value={product.subcategory} />
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold">
                      Specifications and materials
                    </dt>
                    <dd>
                      <Value value={product.specs} />
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold">Materials</dt>
                    <dd>
                      <Value value={product.specs?.materials} />
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold">Colors</dt>
                    <dd>
                      <Value value={product.specs?.colors} />
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold">Technique</dt>
                    <dd>
                      <Value value={product.specs?.technique} />
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold">Construction</dt>
                    <dd>
                      <Value value={product.specs?.construction} />
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold">Design</dt>
                    <dd>
                      <Value value={product.specs?.design} />
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold">Design material</dt>
                    <dd>
                      <Value value={product.specs?.designMaterial} />
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold">Ground material</dt>
                    <dd>
                      <Value value={product.specs?.groundMaterial} />
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold">Quality</dt>
                    <dd>
                      <Value value={product.specs?.quality} />
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold">Size</dt>
                    <dd>
                      <Value value={product.specs?.size} />
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold">Available sizes</dt>
                    <dd>
                      <Value value={product.specs?.sizes} />
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold">Variants</dt>
                    <dd>
                      <Value value={product.variants} />
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold">Tags</dt>
                    <dd>
                      <Value value={product.tags} />
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold">Price fields</dt>
                    <dd>
                      Price: <Value value={product.price} />
                    </dd>
                    <dd>
                      Price on request: <Value value={product.priceOnRequest} />
                    </dd>
                    <dd>
                      Sale price: <Value value={product.salePrice} />
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold">Stock fields</dt>
                    <dd>
                      Stock: <Value value={product.stock} />
                    </dd>
                    <dd>
                      Stock known: <Value value={product.stockKnown} />
                    </dd>
                  </div>
                </dl>
              </article>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
