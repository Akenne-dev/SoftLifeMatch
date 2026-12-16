"use client";

import Image from "next/image";
import { usePathname } from "next/navigation";

/** The big name across the bottom of the landing page. Other pages keep the plain footer. */
export function LandingWordmark() {
  if (usePathname() !== "/") return null;
  // Unoptimised so its burgundy stays exactly the footer's, with no visible edge.
  return <Image src="/brand/wordmark.png" alt="SoftLifeMatch" width={3804} height={480} unoptimized className="h-auto w-full" />;
}
