import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ResetIdleClock } from "@/components/app/idle-logout";
import { Providers } from "@/components/providers";

export const metadata: Metadata = { title: "Set up your profile" };

export default function OnboardingLayout({ children }: { children: ReactNode }) {
  return (
    <Providers>
      <ResetIdleClock />
      {children}
    </Providers>
  );
}
