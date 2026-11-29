import type { MetadataRoute } from "next";

/** Web app manifest: makes the web app installable. There is no native mobile app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "SoftLifeMatch",
    short_name: "SoftLife",
    description: "Meet people. Catch vibes. Find your person.",
    start_url: "/app",
    scope: "/",
    display: "standalone",
    background_color: "#2B050C",
    theme_color: "#2B050C",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
