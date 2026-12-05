import "server-only";
import { createClient } from "next-sanity";

export const sanityClient = createClient({
  projectId: "dp7oth7d",
  dataset: "production",
  apiVersion: "2025-01-01",
  perspective: "published",
  useCdn: true,
});
