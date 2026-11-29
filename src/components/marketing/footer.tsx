import { AtSign, Globe, Mail } from "lucide-react";
import { cacheLife } from "next/cache";
import Link from "next/link";
import { Logo } from "./logo";

const COLUMNS = [
  {
    title: "Company",
    links: [
      { href: "/about", label: "About" },
      { href: "/careers", label: "Careers" },
      { href: "/press", label: "Press kit" },
      { href: "/contact", label: "Contact" },
    ],
  },
  {
    title: "Support",
    links: [
      { href: "/help", label: "Help centre" },
      { href: "/safety", label: "Safety centre" },
      { href: "/community-guidelines", label: "Community guidelines" },
    ],
  },
  {
    title: "Legal",
    links: [
      { href: "/privacy", label: "Privacy policy" },
      { href: "/terms", label: "Terms of service" },
      { href: "/cookies", label: "Cookie policy" },
    ],
  },
];

/** Cached for a day, so the year stays current without making pages dynamic. */
async function CopyrightYear() {
  "use cache";
  cacheLife("days");
  return <>{new Date().getFullYear()}</>;
}

export function MarketingFooter() {
  return (
    <footer className="theme-ivory">
      <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8">
        <div className="grid gap-12 lg:grid-cols-[1.4fr_repeat(3,1fr)]">
          <div>
            <Logo />
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-ink-muted">Your people. Your pace. Your story. A social app for friendship, activities, dating and something real. Adults 18+ only.</p>
            <ul className="mt-6 flex gap-2" aria-label="SoftLifeMatch elsewhere">
              {[
                { icon: AtSign, label: "Social media (accounts launching soon)", href: "/contact" },
                { icon: Mail, label: "Email us", href: "/contact" },
                { icon: Globe, label: "Press kit", href: "/press" },
              ].map(({ icon: I, label, href }) => (
                <li key={label}>
                  <Link href={href} aria-label={label} title={label} className="grid size-10 place-items-center rounded-full bg-ink/10 text-ink transition hover:bg-ink/20">
                    <I className="size-4" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          {COLUMNS.map((col) => (
            <nav key={col.title} aria-label={col.title}>
              <h2 className="font-display text-sm font-bold uppercase tracking-wider text-ink-muted">{col.title}</h2>
              <ul className="mt-4 space-y-2.5">
                {col.links.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} className="text-sm font-medium text-ink underline-offset-4 transition hover:underline">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <div className="mt-14 flex flex-col gap-3 border-t border-ink/25 pt-6 text-xs text-ink-muted sm:flex-row sm:justify-between">
          <p>
            © <CopyrightYear /> SoftLifeMatch. Built in Nigeria for the world.
          </p>
          <p>Legal pages are drafts pending professional legal review.</p>
        </div>
      </div>
    </footer>
  );
}
