import { CalendarDays, Heart, Music, Sparkles, Users, type LucideIcon } from "lucide-react";

/**
 * The four slides of the phone landing page's opening carousel. Only these change;
 * the headline and buttons stay put. Photos live in public/images/landing, and
 * every name here is an example.
 */
export type SlideCard =
  | { kind: "person"; photo: string; title: string; place: string }
  | { kind: "plan"; photo: string; title: string; place: string }
  | { kind: "note"; icon: LucideIcon; title: string; place: string };

export interface HeroSlide {
  /** Read out to screen readers and used to label the slide's dot. */
  name: string;
  photo: { name: string; alt: string };
  badge: { icon: LucideIcon; strong: string; small: string; tone: string };
  cards: [SlideCard, SlideCard];
}

export const HERO_SLIDES: HeroSlide[] = [
  {
    name: "Dating and romantic connections",
    photo: { name: "mobile-couple", alt: "A smiling couple" },
    badge: { icon: Heart, strong: "92%", small: "Chemistry", tone: "bg-[#fbe0dc] text-[#8a1232] border-[#f3a6ae]" },
    cards: [
      { kind: "person", photo: "card-titi", title: "Titi, 26", place: "Lagos" },
      { kind: "person", photo: "card-emeka", title: "Emeka, 37", place: "Enugu" },
    ],
  },
  {
    name: "Friendship and like-minded people",
    photo: { name: "slide-friends", alt: "Two friends laughing together" },
    badge: { icon: Users, strong: "Friends", small: "Same vibe", tone: "bg-[#e4ead9] text-[#2f5023] border-[#a9bba5]" },
    cards: [
      { kind: "person", photo: "card-ada", title: "Aisha, 25", place: "Kaduna" },
      { kind: "person", photo: "card-femi", title: "Femi, 32", place: "Abuja" },
    ],
  },
  {
    name: "Activities, events and social experiences",
    photo: { name: "slide-activities", alt: "Friends laughing outdoors" },
    badge: { icon: CalendarDays, strong: "12", small: "Joining", tone: "bg-[#fde9c4] text-[#6b3b00] border-[#e8b866]" },
    cards: [
      { kind: "plan", photo: "activities", title: "Brunch meetup", place: "Port-Harcourt" },
      { kind: "plan", photo: "friends", title: "Game night", place: "Lekki" },
    ],
  },
  {
    name: "Chemistry and meaningful relationships",
    photo: { name: "slide-together", alt: "A man kissing a woman on the forehead" },
    badge: { icon: Sparkles, strong: "Spark", small: "Take it slow", tone: "bg-[#fbe0dc] text-[#8a1232] border-[#f3a6ae]" },
    cards: [
      { kind: "note", icon: Heart, title: "Same goals", place: "Something real" },
      { kind: "note", icon: Music, title: "Same taste", place: "Live music" },
    ],
  },
];
