import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full font-semibold transition-all duration-200 disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98] [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary: "bg-plum text-cream shadow-soft hover:bg-plum-soft",
        accent: "bg-accent-strong text-white shadow-soft hover:brightness-110",
        coral: "bg-coral text-plum shadow-glow hover:bg-[#ff7d6f]",
        soft: "bg-accent-soft text-accent-ink hover:brightness-[0.97]",
        outline: "border border-plum/15 bg-white text-plum hover:border-plum/30 hover:bg-cream",
        ghost: "text-plum hover:bg-plum/5",
        light: "bg-white/90 text-plum backdrop-blur hover:bg-white",
        danger: "bg-danger text-white hover:brightness-110",
        link: "h-auto rounded-none p-0 text-accent-ink underline-offset-4 hover:underline",
      },
      size: {
        sm: "h-9 px-4 text-sm [&_svg]:size-4",
        md: "h-11 px-5 text-sm [&_svg]:size-4",
        lg: "h-13 px-7 text-base [&_svg]:size-5",
        icon: "size-10 [&_svg]:size-5",
        "icon-sm": "size-8 [&_svg]:size-4",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export interface ButtonProps extends ComponentProps<"button">, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export function Button({ className, variant, size, asChild = false, ...props }: ButtonProps) {
  const Comp = asChild ? Slot.Root : "button";
  return <Comp className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
