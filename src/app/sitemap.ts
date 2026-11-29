import type { MetadataRoute } from "next";
import { PAGES } from "@/content/pages";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = process.env.APP_URL ?? "http://localhost:3000";
  return ["", "signup", "login", ...Object.keys(PAGES)].map((path) => ({ url: `${base}/${path}` }));
}
