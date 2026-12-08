import { ArrowRight } from "lucide-react";
import Link from "next/link";

/** Where each unfinished profile step is completed (the labels come from the server). */
const WHERE: Record<string, string> = {
  "Add a photo": "/app/profile?edit=photos#photos",
  "Write a short bio": "/app/profile?edit=basics#about",
  "Pick at least 3 interests": "/app/profile?edit=interests#interests",
  "Share what you're looking for": "/app/profile?edit=preferences#intentions",
  "Answer 2 profile prompts": "/app/profile?edit=prompts#prompts",
  "Add your city": "/app/profile?edit=basics#about",
  "Share how you like to communicate": "/app/profile?edit=preferences#preferences",
  "Discover your Love DNA": "/app/love-dna",
};

/** The next unfinished steps, each one a link to where it is done. */
export function ProfileNext({ missing, max }: { missing: string[]; max?: number }) {
  if (!missing.length) return null;
  return (
    <ul className="flex flex-wrap items-center gap-2" aria-label="Next steps">
      {missing.slice(0, max).map((step) => (
        <li key={step}>
          <Link href={WHERE[step] ?? "/app/profile"} className="inline-flex items-center gap-1 rounded-full border border-ink/20 px-3 py-1 text-sm font-semibold text-ink transition hover:bg-ink/10">
            {step} <ArrowRight className="size-3.5" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
