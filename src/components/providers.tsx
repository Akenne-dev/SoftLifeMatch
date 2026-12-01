"use client";

import { MotionConfig } from "motion/react";
import { useState, type ReactNode } from "react";
import { Toaster } from "sonner";
import { Provider } from "urql";
import { createUrqlClient } from "@/graphql/client";

export function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(createUrqlClient);
  return (
    <Provider value={client}>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
      <Toaster
        position="top-center"
        toastOptions={{
          classNames: {
            toast: "!rounded-2xl !border-[var(--brand-wine)] !bg-[var(--brand-burgundy)] !text-[#fff3e6] !shadow-lift !font-sans",
            description: "!text-[#efd8d2]",
            actionButton: "!bg-[var(--brand-gold)] !text-[var(--brand-ink)]",
          },
        }}
      />
    </Provider>
  );
}
