import { ArrowRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Reveal } from "./motion";

/**
 * Compact banner: headline on one side, a large photograph filling the other.
 * The photo is stock (Unsplash licence), so nothing here presents the people as members.
 */
export function CoupleShowcase() {
  return (
    <section className="mx-auto max-w-6xl px-5 py-4 sm:px-8 lg:py-6" aria-labelledby="couple-title">
      <Reveal>
        <div className="theme-ivory grid overflow-hidden rounded-[var(--radius-panel)] shadow-lift lg:h-[400px] lg:grid-cols-2">
          <figure className="relative aspect-[3/2] lg:order-2 lg:aspect-auto">
            <Image src="/images/couple.jpg" alt="A man and a woman laughing together at home" fill sizes="(min-width: 1024px) 560px, 100vw" className="object-cover object-[50%_10%]" />
            <figcaption className="absolute bottom-2 right-2 rounded-full bg-black/65 px-2.5 py-1 text-[10px] font-medium text-white">
              Stock photo: Eric Froehling, Unsplash. Not members.
            </figcaption>
          </figure>
          <div className="flex flex-col items-start justify-center p-5 sm:p-8 lg:p-10">
            <h2 id="couple-title" className="font-display text-[clamp(1.9rem,9vw,3.4rem)] font-black uppercase leading-none text-ink lg:text-[clamp(2.4rem,4.4vw,3.4rem)]">
              <span className="block whitespace-nowrap">Real smiles.</span>
              <span className="block whitespace-nowrap text-coral-deep">Real spark.</span>
            </h2>
            <p className="mt-3 max-w-md text-base font-semibold leading-relaxed text-ink sm:text-lg">The best connections feel easy. Start with a laugh and see where it goes.</p>
            <Button asChild className="mt-5 bg-plum text-cream hover:bg-panel">
              <Link href="/signup">
                Start your story <ArrowRight />
              </Link>
            </Button>
          </div>
        </div>
      </Reveal>
    </section>
  );
}
