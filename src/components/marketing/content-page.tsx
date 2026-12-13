import { PAGES } from "@/content/pages";
import { BackButton } from "./back-button";

export function ContentPage({ slug }: { slug: keyof typeof PAGES }) {
  const doc = PAGES[slug]!;
  return (
    <article className="mx-auto max-w-3xl px-5 py-16 sm:px-8 lg:py-24">
      <BackButton className="mb-6" />
      <p className="text-sm font-bold uppercase tracking-[0.18em] text-coral-deep">SoftLifeMatch</p>
      <h1 className="mt-3 font-display text-4xl font-extrabold text-ink sm:text-5xl">{doc.title}</h1>
      <p className="mt-4 text-lg text-ink-muted">{doc.summary}</p>
      <p className="mt-2 text-sm text-ink-muted">Last updated {doc.updated}</p>
      <div className="mt-10 space-y-10">
        {doc.sections.map((s) => (
          <section key={s.heading}>
            <h2 className="font-display text-2xl font-bold text-ink">{s.heading}</h2>
            <div className="mt-3 space-y-3 leading-relaxed text-ink/90">
              {s.body.map((p) => (
                <p key={p.slice(0, 40)}>{p}</p>
              ))}
            </div>
          </section>
        ))}
      </div>
    </article>
  );
}

export function contentMetadata(slug: keyof typeof PAGES) {
  const doc = PAGES[slug]!;
  return { title: doc.title, description: doc.summary };
}
