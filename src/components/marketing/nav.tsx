"use client";

import { ChevronDown, Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Logo } from "./logo";

type NavLink = { href: string; label: string };

const LINKS: (NavLink | { label: string; items: NavLink[] })[] = [
  { href: "/", label: "Home" },
  {
    label: "Features",
    items: [
      { href: "/#how-it-works", label: "How it works" },
      { href: "/#features", label: "All features" },
      { href: "/#discover", label: "Ways to connect" },
      { href: "/#pricing", label: "Pricing" },
    ],
  },
  {
    label: "Community",
    items: [
      { href: "/community-guidelines", label: "Community guidelines" },
      { href: "/help", label: "Help centre" },
      { href: "/contact", label: "Contact" },
    ],
  },
  { href: "/#safety", label: "Safety" },
  { href: "/about", label: "About" },
];

const linkClass = "flex items-center gap-1 rounded-full px-3 py-2 text-[15px] font-semibold transition hover:bg-ink/5 xl:px-4";

/** The current page is highlighted. Read inside Suspense, as the address isn't known while pre-rendering. */
function PageLink({ href, label }: NavLink) {
  const current = usePathname() === href;
  return (
    <Link href={href} aria-current={current ? "page" : undefined} className={cn(linkClass, current ? "text-[#8a1232]" : "text-ink")}>
      {label}
    </Link>
  );
}

function Dropdown({ label, items }: { label: string; items: NavLink[] }) {
  const [open, setOpen] = useState(false);
  return (
    <li
      className="relative"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}
    >
      <button type="button" className={cn(linkClass, "text-ink")} aria-expanded={open} onClick={() => setOpen(true)}>
        {label} <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} />
      </button>
      {open ? (
        <ul className="theme-ivory absolute left-0 top-full z-50 w-60 rounded-2xl border border-ink/10 p-1.5 shadow-lift">
          {items.map((item) => (
            <li key={item.href}>
              <Link href={item.href} onClick={() => setOpen(false)} className="block rounded-xl px-3 py-2.5 text-sm font-semibold text-ink hover:bg-ink/5">
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </li>
  );
}

export function MarketingNav() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header className={cn("sticky top-0 z-40 border-b border-ink/10 bg-[#fdf2ea] text-ink transition-shadow duration-300", scrolled && "shadow-lift")}>
      <nav aria-label="Main" className="mx-auto flex h-18 max-w-[1440px] items-center justify-between gap-6 px-5 lg:h-20 lg:px-[4.5%]">
        <Link href="/" className="shrink-0" aria-label="SoftLifeMatch home">
          <Logo />
        </Link>
        <ul className="hidden items-center gap-1 lg:flex">
          {LINKS.map((l) =>
            "items" in l ? (
              <Dropdown key={l.label} {...l} />
            ) : (
              <li key={l.href}>
                <Suspense
                  fallback={
                    <Link href={l.href} className={cn(linkClass, "text-ink")}>
                      {l.label}
                    </Link>
                  }
                >
                  <PageLink {...l} />
                </Suspense>
              </li>
            ),
          )}
        </ul>
        <div className="hidden shrink-0 items-center gap-3 whitespace-nowrap lg:flex">
          <Link href="/login" className="rounded-full border border-[#740c2c] px-7 py-2.5 text-sm font-bold text-[#740c2c] transition hover:bg-[#740c2c]/5">
            Log in
          </Link>
          <Link href="/signup" className="rounded-full bg-[#740c2c] px-7 py-2.5 text-sm font-bold text-white transition hover:bg-[#8c1238]">
            Sign up
          </Link>
        </div>
        <Button variant="ghost" size="icon" className="lg:hidden" aria-expanded={open} aria-controls="mobile-menu" aria-label={open ? "Close menu" : "Open menu"} onClick={() => setOpen((o) => !o)}>
          {open ? <X className="!size-7" /> : <Menu className="!size-7" />}
        </Button>
      </nav>
      {open ? (
        <div id="mobile-menu" className="max-h-[calc(100dvh-4.5rem)] overflow-y-auto border-t border-ink/15 px-5 pb-6 pt-2 lg:hidden">
          <ul className="space-y-1">
            {LINKS.flatMap((l) => ("items" in l ? l.items : [l])).map((l) => (
              <li key={l.href}>
                <Link href={l.href} onClick={() => setOpen(false)} className="block rounded-2xl px-4 py-3 text-base font-medium text-ink hover:bg-ink/5">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <Button asChild variant="outline">
              <Link href="/login">Log in</Link>
            </Button>
            <Button asChild>
              <Link href="/signup">Sign up</Link>
            </Button>
          </div>
        </div>
      ) : null}
    </header>
  );
}
