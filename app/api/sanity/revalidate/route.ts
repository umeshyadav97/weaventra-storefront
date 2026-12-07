import { revalidatePath, revalidateTag } from "next/cache";
import type { NextRequest } from "next/server";
import { parseBody } from "next-sanity/webhook";
import { SANITY_PRODUCTS_CACHE_TAG } from "@/lib/sanity/products";

interface SanityProductWebhookPayload {
  _type?: string;
}

export async function POST(request: NextRequest) {
  const secret = process.env.SANITY_REVALIDATE_SECRET;
  if (!secret) {
    return Response.json({ message: "Webhook verification is not configured." }, { status: 500 });
  }

  try {
    const { isValidSignature, body } = await parseBody<SanityProductWebhookPayload>(request, secret);
    if (isValidSignature !== true) {
      return Response.json({ message: "Invalid webhook signature." }, { status: 401 });
    }
    if (body?._type !== "product") {
      return Response.json({ message: "Expected a product webhook." }, { status: 400 });
    }

    revalidateTag(SANITY_PRODUCTS_CACHE_TAG, { expire: 0 });
    revalidatePath("/products");
    revalidatePath("/search");
    revalidatePath("/products/[slug]", "page");
    revalidatePath("/categories/[slug]", "page");

    return Response.json({ revalidated: true, type: body._type });
  } catch {
    return Response.json({ message: "Unable to revalidate Sanity product data." }, { status: 500 });
  }
}
