import { ArrowRight, BadgeCheck, CalendarDays, CirclePlay, Heart, MapPin, Users, type LucideIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { DoodleHeart, Photo, SampleNote, scaleFor, Sparks } from "./design";

/** The phone design: its screen runs from x 55 to 832, and the hero starts at y 212. */
const WIDTH = 777;

function Hero() {
  const { u, at, type } = scaleFor(WIDTH, 55, 212);
  const button = "flex items-center justify-center whitespace-nowrap rounded-full font-bold transition";
  const people: { name: string; photo: string; age: number; city: string; x: number; y: number; turn: number }[] = [
    { name: "Titi", photo: "card-titi", age: 24, city: "Lagos", x: 424, y: 748, turn: -5 },
    { name: "Emeka", photo: "card-emeka", age: 27, city: "Abuja", x: 614, y: 775, turn: 7 },
  ];
  return (
    <section className="relative overflow-hidden bg-[radial-gradient(80%_55%_at_75%_35%,#6a1227_0%,#470b17_50%,#3c0910_100%)] text-[#fff6ee]" style={{ height: u(908) }}>
      {/* The couple, fading into the background on the left and underneath. */}
      <div style={{ ...at(405, 292, 427, 600), maskImage: "linear-gradient(90deg, transparent 0%, #000 36%), linear-gradient(180deg, transparent 0%, #000 14%, #000 68%, transparent 100%)", maskComposite: "intersect" }}>
        <Image src="/images/landing/mobile-couple.webp" alt="A smiling couple" fill sizes="60vw" preload className="object-cover object-top" />
      </div>
      <DoodleHeart style={at(698, 300, 58, 54)} className="text-[#fbc766]" />
      <Sparks style={{ ...at(758, 296, 36, 40) }} className="text-[#fbc766]" />

      <p className="flex items-center whitespace-nowrap rounded-full border border-white/25 bg-white/5 font-medium" style={{ ...at(89, 262, 403, 54), ...type(24), paddingLeft: u(27), gap: u(16) }}>
        <span className="rounded-full bg-[#fbc766]" style={{ width: u(16), height: u(16) }} aria-hidden />
        Friendship · Dating · Activities
      </p>
      <h1 className="whitespace-nowrap font-display font-extrabold tracking-tight [text-shadow:0_2px_14px_rgb(60_9_16/0.65)]" style={{ ...at(90, 340), ...type(51, 56.4) }}>
        Meet your
        <br />
        people.
        <br />
        <span className="text-[#fbc766]">Catch feelings.</span>
        <br />
        Make
        <br />
        memories.
      </h1>
      <p className="whitespace-nowrap text-[#fbeae4]" style={{ ...at(90, 648), ...type(25, 33.5) }}>
        A social discovery platform
        <br />
        for friendships, activity
        <br />
        partners, casual dating,
        <br />
        slow dating and
        <br />
        meaningful relationships.
      </p>
      <Link href="/signup" className={cn(button, "bg-[#fbc766] text-[#3a0a16]")} style={{ ...at(88, 855, 312, 76), ...type(26), gap: u(18) }}>
        Find Your Vibe <ArrowRight style={{ width: u(30), height: u(30) }} />
      </Link>
      <Link href="#how-it-works" className={cn(button, "border border-[#c0304f]")} style={{ ...at(88, 946, 312, 74), ...type(25), gap: u(16) }}>
        <CirclePlay style={{ width: u(36), height: u(36) }} strokeWidth={1.7} /> See How It Works
      </Link>

      {people.map((p) => (
        <div key={p.name} className="overflow-hidden shadow-[0_12px_28px_-10px_rgb(0_0_0/0.6)]" style={{ ...at(p.x, p.y, 186, 246), borderRadius: u(20), border: `${u(4)} solid #fdf0ea`, rotate: `${p.turn}deg`, zIndex: p.turn < 0 ? 2 : 1 }}>
          <Image src={`/images/landing/${p.photo}.webp`} alt="" fill sizes="25vw" preload className="object-cover" />
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent" style={{ height: u(110) }} />
          <p className="absolute flex items-center whitespace-nowrap font-bold" style={{ left: u(14), bottom: u(36), ...type(22, 28), gap: u(6) }}>
            {p.name}, {p.age} <BadgeCheck className="fill-[#e0335a] text-white" style={{ width: u(20), height: u(20) }} aria-label="Verified" />
          </p>
          <p className="absolute flex items-center whitespace-nowrap" style={{ left: u(14), bottom: u(10), ...type(19, 24), gap: u(5) }}>
            <MapPin style={{ width: u(18), height: u(18) }} /> {p.city}
          </p>
          <span className="absolute grid place-items-center rounded-full bg-white text-[#e0335a]" style={{ right: u(10), bottom: u(14), width: u(40), height: u(40) }} aria-hidden>
            <Heart className="fill-current" style={{ width: u(22), height: u(22) }} />
          </span>
        </div>
      ))}
      <div className="z-[3] flex items-center justify-center rounded-full bg-[#fbe0dc] text-[#8a1232] shadow-lg" style={{ ...at(550, 692, 168, 80), border: `${u(2)} solid #f3a6ae`, rotate: "7deg", gap: u(14) }}>
        <Heart style={{ width: u(42), height: u(42) }} strokeWidth={1.7} />
        <p className="font-bold" style={type(19, 23)}>
          <span className="block font-display font-extrabold" style={type(28, 30)}>
            92%
          </span>
          Chemistry
        </p>
      </div>
      <Sparks style={at(706, 668, 34, 38)} className="text-[#fbc766]" />

      {/* Part of the design; it doesn't scroll anything. */}
      <div className="flex items-center" style={{ ...at(391, 1052, 120, 9), gap: u(15) }} aria-hidden>
        {[13, 25, 16, 20].map((w, i) => (
          <span key={w} className={cn("rounded-full", i === 1 ? "bg-[#fbc766]" : "bg-white/35")} style={{ width: u(w), height: u(8) }} />
        ))}
      </div>
      <SampleNote style={{ ...at(560, 1030), ...type(14, 18) }}>Sample profiles, not members</SampleNote>
      <svg viewBox="0 0 777 70" preserveAspectRatio="none" className="absolute inset-x-0 -bottom-px w-full text-[#fbe4da]" style={{ height: u(62) }} aria-hidden>
        <path d="M0 52C110 8 245 30 390 44c160 15 285 6 387-44v70H0z" fill="currentColor" />
      </svg>
    </section>
  );
}

function MoreThanDating() {
  const { u, type } = scaleFor(WIDTH);
  const cards: { icon: LucideIcon; title: string; body: string[]; tone: string; accent: string }[] = [
    { icon: Heart, title: "Dating", body: ["From casual vibes", "to something", "serious."], tone: "bg-[#f9d8d8]", accent: "text-[#2b0a12]" },
    { icon: Users, title: "Friendship", body: ["Meet genuine", "people, build", "real connections."], tone: "bg-[#e3e7d3]", accent: "text-[#2f5023]" },
    { icon: CalendarDays, title: "Activities", body: ["Find event buddies,", "travel mates and", "people to explore", "life with."], tone: "bg-[#fbe4c4]", accent: "text-[#2b0a12]" },
  ];
  return (
    <section className="bg-[linear-gradient(180deg,#fbe4da_0%,#fdf2ea_75%)] text-[#2b0a12]" style={{ paddingTop: u(34), paddingBottom: u(34) }}>
      <h2 className="whitespace-nowrap text-center font-display font-extrabold tracking-tight" style={type(46, 56)}>
        More than just <span className="text-[#a3213f]">dating.</span>
      </h2>
      <p className="text-center" style={{ ...type(24.5, 33), marginTop: u(8) }}>
        Connect, bond, explore and build the kind of
        <br />
        relationships that fit your life.
      </p>
      <ul className="grid grid-cols-3" style={{ gap: u(21), padding: `${u(36)} ${u(26)} 0` }}>
        {cards.map(({ icon: Icon, title, body, tone, accent }) => (
          <li key={title} className={tone} style={{ borderRadius: u(24), padding: `${u(24)} ${u(20)} ${u(36)}` }}>
            <Icon className={accent} style={{ width: u(48), height: u(48) }} strokeWidth={1.8} />
            <h3 className={cn("whitespace-nowrap font-display font-bold", accent)} style={{ ...type(28, 36), marginTop: u(14) }}>
              {title}
            </h3>
            <p style={{ ...type(21.5, 30), marginTop: u(8) }}>
              {body.map((line) => (
                <span key={line} className="block whitespace-nowrap">
                  {line}
                </span>
              ))}
            </p>
          </li>
        ))}
      </ul>
      <Photo name="mobile-group" alt="Friends laughing together outdoors" sizes="95vw" className="relative" style={{ height: u(215), margin: `${u(32)} ${u(30)} 0`, borderRadius: u(34) }} />
    </section>
  );
}

/** The phone and small-tablet design. */
export function LandingMobile() {
  return (
    <div className="bg-[#fdf2ea] lg:hidden">
      <div className="mx-auto max-w-[560px] [container-type:inline-size]">
        <Hero />
        <MoreThanDating />
      </div>
    </div>
  );
}
