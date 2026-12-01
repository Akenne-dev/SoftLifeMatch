import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full font-semibold transition-all duration-200 disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98] [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        // Burgundy on light surfaces; cream on wine ones.
        primary: "bg-primary text-on-primary shadow-soft hover:bg-primary-hover active:bg-primary",
        // The current mode's colour: wine for dating, sage for friendship.
        accent: "bg-accent-strong text-white shadow-soft hover:brightness-110 active:brightness-95",
        // Champagne gold, for the main call to action.
        coral: "border border-[#cf9c46] bg-coral text-plum shadow-soft hover:bg-coral-hover active:brightness-95",
        soft: "bg-accent-soft text-accent-ink hover:brightness-[0.97]",
        outline: "border border-ink/30 bg-transparent text-ink hover:border-ink/60 hover:bg-ink/5 active:bg-ink/10",
        ghost: "text-ink hover:bg-ink/10",
        light: "border border-ink/20 bg-surface text-ink hover:border-ink/40 hover:bg-surface-muted",
        danger: "bg-danger-fill text-white hover:brightness-110",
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
