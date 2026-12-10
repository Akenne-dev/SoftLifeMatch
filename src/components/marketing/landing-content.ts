import { CalendarDays, Coffee, Dumbbell, Flag, Gamepad2, Heart, Lock, Music, Plane, ShieldCheck, Users, Zap, type LucideIcon } from "lucide-react";

/**
 * The words in the top part of the landing page, used by both the wide-screen and
 * the phone layout so they always say the same thing. Text is split into lines as
 * the wide design breaks it; the phone layout joins the lines and wraps freely.
 * Change wording here.
 */
export const HIGHLIGHTS: { icon: LucideIcon; title: string; lines: string[] }[] = [
  { icon: Heart, title: "Date", lines: ["From chemistry to", "something real"] },
  { icon: Users, title: "Friendship", lines: ["Meet like-minded", "people and build", "real connections"] },
  { icon: CalendarDays, title: "Activities", lines: ["Find people for events,", "trips, workouts and", "shared interests"] },
  { icon: Zap, title: "Vibe Matching", lines: ["Go beyond photos. Match", "on interests, lifestyle and", "relationship goals."] },
];

export const DATING = {
  heading: ["Date with", "intention"],
  lines: ["Explore meaningful connections,", "from casual dating to a long-term", "relationship."],
  cta: "Start Dating",
  photo: { name: "dating-leye-ojeniyi", alt: "A smiling couple, photographed by Leye Ojeniyi" },
};

export const FRIENDS = {
  heading: ["Make", "real friends"],
  lines: ["Find your kind of people, expand", "your circle and build genuine", "friendships."],
  cta: "Find Friends",
  photo: { name: "friends", alt: "Two friends laughing" },
};

export const ACTIVITIES = {
  heading: ["Do more", "with people", "who get you"],
  lines: ["From brunches and game nights to", "travel, concerts and fitness, find", "activity partners and live more."],
  cta: "Explore Activities",
  photo: { name: "activities", alt: "Friends talking and laughing over drinks" },
};

export const ACTIVITY_CHIPS: { icon: LucideIcon; label: string; tone: string }[] = [
  { icon: Coffee, label: "Brunch", tone: "bg-[#fde2b0] text-[#6b3b00]" },
  { icon: Plane, label: "Travel", tone: "bg-[#dcecd8] text-[#123c4a]" },
  { icon: Music, label: "Concerts", tone: "bg-[#fbdcdb] text-[#740c2c]" },
  { icon: Dumbbell, label: "Workouts", tone: "bg-[#dcead2] text-[#1d3b1c]" },
  { icon: Gamepad2, label: "Game Nights", tone: "bg-[#fbdcdb] text-[#740c2c]" },
];

/** Reasons to join. Member quotes can replace these once real members give them. */
export const REASONS_HEADING = ["Why people", "will love it", "here"];
export const REASONS: { icon: LucideIcon; lines: string[]; footer: string }[] = [
  { icon: Heart, lines: ["Join for friendship, romance", "or both. Your intention", "shows on your profile, so", "nobody has to guess."], footer: "Your choice" },
  { icon: CalendarDays, lines: ["Post a plan or join one:", "brunches, concerts, game", "nights and more near you."], footer: "Real plans" },
  { icon: ShieldCheck, lines: ["Report, block and privacy", "controls are built in from", "the very first day."], footer: "Safety first" },
];

export const TRUST = {
  heading: ["Trust &", "Safety First"],
  lines: ["A welcoming and secure space", "for genuine connections."],
  photo: { name: "safetys", alt: "A woman relaxing with headphones" },
  items: [
    { icon: ShieldCheck, title: "Verified Profiles", body: "Keep it real with photo verification." },
    { icon: Lock, title: "Privacy Controls", body: "You're in charge of your experience." },
    { icon: Flag, title: "Report & Block", body: "Easily report or block suspicious users." },
    { icon: Users, title: "A Respectful Community", body: "Built on kindness, consent and real intent." },
  ] satisfies { icon: LucideIcon; title: string; body: string }[],
};

export const BANNER = {
  heading: "Ready to meet your people?",
  body: "Join SoftLifeMatch today and discover friendship, fun, chemistry and more.",
  cta: "Find Your Vibe",
};
