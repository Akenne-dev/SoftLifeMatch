import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Providers } from "@/components/providers";

export const metadata: Metadata = { title: "Set up your profile" };

export default function OnboardingLayout({ children }: { children: ReactNode }) {
  return <Providers>{children}</Providers>;
}
