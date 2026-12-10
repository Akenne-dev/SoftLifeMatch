import { ArrowRight, BadgeCheck, Check, Heart, MapPin, Phone, ShieldCheck, Star, Users, type LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { DoodleHeart, Lines, Photo, scaleFor, Sparks } from "./design";
import { ACTIVITIES, ACTIVITY_CHIPS, BANNER, DATING, FRIENDS, HIGHLIGHTS, REASONS, REASONS_HEADING, TRUST } from "./landing-content";

const WIDTH = 1024;
/** Positions inside a card are measured from the card's own corner. */
const { at: inside } = scaleFor(WIDTH);

/** A section of the design, from `top` to `bottom` in its own coordinates. */
function section(top: number, bottom: number) {
  const scale = scaleFor(WIDTH, 0, top);
  return { ...scale, height: scale.u(bottom - top) };
}

function Band({ className, height, children, label }: { className: string; height: string; children: ReactNode; label?: string }) {
  return (
    <div className={className}>
      {/* The background runs edge to edge; the layout stops growing on very wide screens. */}
      <section aria-label={label} className="mx-auto w-full max-w-[1440px] [container-type:inline-size]">
        <div className="relative" style={{ height }}>
          {children}
        </div>
      </section>
    </div>
  );
}

const pill = "flex items-center justify-center rounded-full font-bold transition";

function Hero() {
  const { u, at, type, height } = section(96, 545);
  const trust: [LucideIcon, string, number, number][] = [
    [Users, "Adults 18+ only", 52, 89],
    [ShieldCheck, "Photo verification", 220, 256],
    [Phone, "Web app, no download", 398, 433],
  ];
  const card = "bg-[#fdf3ec] text-[#2b0a12] shadow-[0_10px_30px_-12px_rgb(0_0_0/0.55)]";
  return (
    <Band className="overflow-hidden bg-[radial-gradient(70%_110%_at_66%_0%,#671628_0%,#4c0a18_45%,#420612_100%)] text-[#fff6ee]" height={height}>
      <span className="rounded-full bg-white/[0.045]" style={at(655, -40, 330, 290)} aria-hidden />

      <p className="flex items-center rounded-full border border-white/20 bg-white/5 font-bold" style={{ ...at(52, 132, 307, 27), ...type(11.2), paddingLeft: u(13), gap: u(8) }}>
        <span className="rounded-full bg-[#fbc766]" style={{ width: u(8), height: u(8) }} aria-hidden />
        Friendship · Activities · Dating · Something real
      </p>
      <h1 className="whitespace-nowrap font-display font-extrabold tracking-tight" style={{ ...at(51, 178), ...type(38, 44.3) }}>
        Meet your people.
        <br />
        <span className="text-[#fbc766]">Catch feelings.</span>
        <br />
        Make memories.
      </h1>
      <p className="whitespace-nowrap text-[#fbeae4]" style={{ ...at(53, 322), ...type(15, 21.8) }}>
        Whether you&apos;re looking for your next best friend, <br />a partner for your next adventure, a little <br />
        chemistry or something real, SoftLifeMatch <br />
        helps you meet people who match your energy.
      </p>
      <Link href="/signup" className={cn(pill, "bg-[#fbc766] text-[#3a0a16] hover:bg-[#ffd589]")} style={{ ...at(52, 429, 202, 45), ...type(14), gap: u(12) }}>
        Find Your Vibe <ArrowRight style={{ width: u(17), height: u(17) }} />
      </Link>
      <Link href="#how-it-works" className={cn(pill, "border border-white/75 hover:bg-white/10")} style={{ ...at(270, 429, 183, 45), ...type(14) }}>
        See How It Works
      </Link>
      <ul>
        {trust.map(([Icon, label, x, textX]) => (
          <li key={label}>
            <span className="grid place-items-center bg-white/10" style={{ ...at(x, 493, 28, 28), borderRadius: u(8) }} aria-hidden>
              <Icon style={{ width: u(16), height: u(16) }} />
            </span>
            <span className="whitespace-nowrap font-medium" style={{ ...at(textX, 499), ...type(12.2, 16) }}>
              {label}
            </span>
          </li>
        ))}
      </ul>

      {/* Photographs */}
      <Sparks style={at(490, 138, 36, 40)} className="text-[#fbc766]" />
      <DoodleHeart style={at(862, 120, 34, 31)} className="text-[#a8213f]" weight={1.8} />
      <Photo name="hero-woman" alt="A woman laughing outdoors" priority style={{ ...at(520, 145, 210, 286), borderRadius: `${u(34)} ${u(18)} ${u(30)} ${u(26)}`, border: `${u(2)} solid #fdf3ec` }} />
      <Photo name="hero-man" alt="A smiling man in sunglasses" priority style={{ ...at(736, 121, 120, 97), borderRadius: u(18), border: `${u(2)} solid #fdf3ec` }} />
      <Photo name="hero-couple2" alt="A couple close together" priority style={{ ...at(735, 221, 139, 138), borderRadius: u(20), border: `${u(2)} solid #fdf3ec` }} />
      <Photo name="brunch-friends" alt="Three friends laughing together" priority style={{ ...at(675, 341, 278, 169), borderRadius: `${u(30)} ${u(16)} ${u(24)} ${u(22)}`, border: `${u(2)} solid #fdf3ec` }} />

      <div className={card} style={{ ...at(857, 192, 117, 128), borderRadius: u(14) }}>
        <span className="grid place-items-center rounded-full bg-[#9a5a17] text-[#fff2d8]" style={{ ...inside(13, 12, 17, 17) }} aria-hidden>
          <Star className="fill-current" style={{ width: u(9), height: u(9) }} />
        </span>
        <p className="whitespace-nowrap font-bold" style={{ ...inside(35, 13), ...type(11.5, 15) }}>
          Your Vibe
        </p>
        <ul>
          {["Music", "Travel", "Good food", "Deep convos"].map((item, i) => (
            <li key={item}>
              <span className="grid place-items-center rounded-full bg-white text-[#740c2c]" style={inside(13, 40 + i * 20.5, 13, 13)} aria-hidden>
                <Check style={{ width: u(9), height: u(9) }} strokeWidth={3} />
              </span>
              <span className="whitespace-nowrap font-medium" style={{ ...inside(34, 39 + i * 20.5), ...type(11, 15) }}>
                {item}
              </span>
            </li>
          ))}
        </ul>
      </div>

      <div className={card} style={{ ...at(467, 337, 206, 85), borderRadius: u(14) }}>
        <Photo name="face-1" alt="" sizes="60px" className="rounded-full" style={inside(13, 12, 39, 39)} />
        <p className="flex items-center whitespace-nowrap font-bold" style={{ ...inside(60, 13), ...type(13, 17), gap: u(4) }}>
          Tomi, 26 <BadgeCheck className="fill-[#1d7fd6] text-white" style={{ width: u(14), height: u(14) }} aria-label="Verified" />
        </p>
        <p className="flex items-center whitespace-nowrap text-[#5c3a40]" style={{ ...inside(59, 34), ...type(10.5, 14), gap: u(3) }}>
          <MapPin className="text-[#740c2c]" style={{ width: u(10), height: u(10) }} /> Lagos, Nigeria
        </p>
        <p className="grid place-items-center whitespace-nowrap rounded-full bg-[#c9efd5] font-bold text-[#10462a]" style={{ ...inside(60, 56, 65, 18), ...type(10, 13) }}>
          92% Match
        </p>
        <span className="grid place-items-center rounded-full bg-[#740c2c] text-white" style={inside(162, 27, 31, 31)} aria-hidden>
          <Heart className="fill-current" style={{ width: u(15), height: u(15) }} />
        </span>
      </div>

      <div className={card} style={{ ...at(765, 456, 209, 57), borderRadius: u(14) }}>
        {["face-1", "face-2", "face-3"].map((face, i) => (
          <Photo key={face} name={face} alt="" sizes="50px" className="rounded-full" style={{ ...inside(13 + i * 15, 14, 29, 29), border: `${u(1.5)} solid #fdf3ec` }} />
        ))}
        <p className="whitespace-nowrap font-bold" style={{ ...inside(77, 12), ...type(10.8, 15) }}>
          Activity: Brunch Meetup
        </p>
        <p className="whitespace-nowrap text-[#4a2a30]" style={{ ...inside(77, 30), ...type(10.8, 15) }}>
          12 people joining
        </p>
      </div>
    </Band>
  );
}

function Highlights() {
  const { u, at, type, height } = section(545, 675);
  const columns = [
    [66, 130],
    [304, 368],
    [533, 597],
    [774, 838],
  ];
  return (
    <Band className="bg-[#fdf1e7] text-[#2b0a12]" height={height} label="What you can do">
      {[279, 508, 748].map((x) => (
        <span key={x} className="bg-[#e9d3c8]" style={at(x, 567, 1, 70)} aria-hidden />
      ))}
      {HIGHLIGHTS.map(({ icon: Icon, title, lines }, i) => (
        <div key={title}>
          <span className="grid place-items-center bg-[#fbe2dc] text-[#8a1232]" style={{ ...at(columns[i]![0]!, 566, 46, 46), borderRadius: u(12) }} aria-hidden>
            <Icon style={{ width: u(24), height: u(24) }} strokeWidth={1.8} />
          </span>
          <h2 className="whitespace-nowrap font-display font-bold" style={{ ...at(columns[i]![1]!, 566), ...type(14.5, 19) }}>
            {title}
          </h2>
          <p className="whitespace-nowrap" style={{ ...at(columns[i]![1]!, 588), ...type(12.3, 17) }}>
            <Lines of={lines} />
          </p>
        </div>
      ))}
    </Band>
  );
}

function Button({ href, children, style, tone = "wine", u }: { href: string; children: ReactNode; style: React.CSSProperties; tone?: "wine" | "green" | "gold"; u: (n: number) => string }) {
  const tones = { wine: "bg-[#740c2c] text-white hover:bg-[#8c1238]", green: "bg-[#1d3b1c] text-white hover:bg-[#2a5228]", gold: "bg-[#fbc766] text-[#3a0a16] hover:bg-[#ffd589]" };
  return (
    <Link href={href} className={cn(pill, "whitespace-nowrap", tones[tone])} style={{ ...style, gap: u(10) }}>
      {children} <ArrowRight style={{ width: u(15), height: u(15) }} />
    </Link>
  );
}

function DatingAndFriends() {
  const { u, at, type, height } = section(675, 889);
  const corners = `${u(80)} ${u(18)} ${u(18)} ${u(18)}`;
  return (
    <Band className="bg-[linear-gradient(90deg,#fadcd9_0%,#fadcd9_50%,#e2e7d5_50%,#e2e7d5_100%)] text-[#2b0a12]" height={height}>
      <h2 className="whitespace-nowrap font-display font-extrabold tracking-tight text-[#740c2c]" style={{ ...at(49, 696), ...type(28, 29) }}>
        <Lines of={DATING.heading} />
      </h2>
      <DoodleHeart style={at(222, 697, 30, 28)} className="text-[#a8213f]" />
      <p className="whitespace-nowrap" style={{ ...at(50, 760), ...type(12.4, 17.5) }}>
        <Lines of={DATING.lines} />
      </p>
      <Button href="/signup" u={u} style={{ ...at(50, 821, 137, 34), ...type(12) }}>
        {DATING.cta}
      </Button>
      {/* Upright, with a barely rounded bottom-right corner, so the photographer's name stays in view. */}
      <Photo {...DATING.photo} style={{ ...at(330, 690, 157, 196), borderRadius: `${u(60)} ${u(18)} ${u(3)} ${u(18)}` }} />

      <h2 className="whitespace-nowrap font-display font-extrabold tracking-tight text-[#1d3b1c]" style={{ ...at(537, 696), ...type(28, 29) }}>
        <Lines of={FRIENDS.heading} />
      </h2>
      <Sparks style={at(688, 702, 27, 30)} className="text-[#a8213f]" />
      <p className="whitespace-nowrap" style={{ ...at(538, 760), ...type(12.4, 17.5) }}>
        <Lines of={FRIENDS.lines} />
      </p>
      <Button href="/signup" tone="green" u={u} style={{ ...at(538, 821, 139, 34), ...type(12) }}>
        {FRIENDS.cta}
      </Button>
      <Photo {...FRIENDS.photo} style={{ ...at(763, 692, 224, 180), borderRadius: corners }} />
    </Band>
  );
}

function DoMore() {
  const { u, at, type, height } = section(889, 1123);
  // x, y and width of each activity label.
  const places = [
    [793, 916, 94],
    [880, 951, 89],
    [765, 980, 108],
    [875, 1008, 106],
    [793, 1054, 128],
  ];
  return (
    <Band className="bg-[#fcf0e6] text-[#2b0a12]" height={height}>
      <h2 className="whitespace-nowrap font-display font-extrabold tracking-tight text-[#740c2c]" style={{ ...at(49, 910), ...type(26, 27) }}>
        <Lines of={ACTIVITIES.heading} />
      </h2>
      <Users className="text-[#8a1232]" style={at(187, 905, 31, 31)} strokeWidth={1.7} aria-hidden />
      <p className="whitespace-nowrap" style={{ ...at(50, 998), ...type(12.4, 17.5) }}>
        <Lines of={ACTIVITIES.lines} />
      </p>
      <Button href="/signup" u={u} style={{ ...at(50, 1061, 178, 35), ...type(12) }}>
        {ACTIVITIES.cta}
      </Button>
      <Photo {...ACTIVITIES.photo} sizes="60vw" style={{ ...at(319, 909, 481, 187), borderRadius: `${u(90)} ${u(22)} ${u(90)} ${u(22)}` }} />
      <ul>
        {ACTIVITY_CHIPS.map(({ icon: Icon, label, tone }, i) => {
          const [x, y, w] = places[i]!;
          return (
            <li key={label} className={cn("flex items-center justify-center whitespace-nowrap rounded-full font-bold shadow-sm", tone)} style={{ ...at(x!, y!, w, 38), ...type(11.5), gap: u(8), border: `${u(2.5)} solid #fff8f2` }}>
              <Icon style={{ width: u(18), height: u(18) }} /> {label}
            </li>
          );
        })}
      </ul>
    </Band>
  );
}

function Reasons() {
  const { u, at, type, height } = section(1123, 1262);
  // x and width of each card.
  const places = [
    [251, 231],
    [499, 237],
    [753, 235],
  ];
  return (
    <Band className="bg-[#fadbd8] text-[#2b0a12]" height={height}>
      <h2 className="whitespace-nowrap font-display font-extrabold tracking-tight" style={{ ...at(49, 1150), ...type(22, 25) }}>
        <Lines of={REASONS_HEADING} />
      </h2>
      <DoodleHeart style={at(186, 1142, 30, 28)} className="text-[#a8213f]" />
      <span className="rounded-full bg-[#f0a9ac]" style={at(49, 1234, 104, 3)} aria-hidden />
      {REASONS.map(({ icon: Icon, lines, footer }, i) => (
        <div key={footer} className="bg-[#fdf0ea] shadow-sm" style={{ ...at(places[i]![0]!, 1139, places[i]![1], 104), borderRadius: u(14) }}>
          <span className="grid place-items-center rounded-full bg-[#fbdcdb] text-[#740c2c]" style={inside(16, 25, 46, 46)} aria-hidden>
            <Icon style={{ width: u(22), height: u(22) }} strokeWidth={1.8} />
          </span>
          <p className="whitespace-nowrap" style={{ ...inside(79, 13), ...type(11, 14.5) }}>
            <Lines of={lines} />
          </p>
          <p className="whitespace-nowrap font-bold text-[#5a0a1f]" style={{ ...inside(79, 78), ...type(11.5, 15) }}>
            — {footer}
          </p>
        </div>
      ))}
    </Band>
  );
}

function Trust() {
  const { u, at, type, height } = section(1262, 1427);
  const places = [
    [305, 1292],
    [540, 1292],
    [305, 1346],
    [540, 1346],
  ];
  return (
    <Band className="bg-[#fcf0e6] text-[#2b0a12]" height={height}>
      <span className="grid place-items-center bg-[#fbe0d2] text-[#8a1232]" style={{ ...at(46, 1292, 46, 46), borderRadius: u(12) }} aria-hidden>
        <ShieldCheck style={{ width: u(28), height: u(28) }} strokeWidth={1.8} />
      </span>
      <h2 className="whitespace-nowrap font-display font-extrabold tracking-tight" style={{ ...at(99, 1294), ...type(22, 24) }}>
        <Lines of={TRUST.heading} />
      </h2>
      <p className="whitespace-nowrap" style={{ ...at(69, 1351), ...type(12.4, 17.5) }}>
        <Lines of={TRUST.lines} />
      </p>
      <span className="bg-[#e9d3c8]" style={at(277, 1292, 1, 114)} aria-hidden />
      {TRUST.items.map(({ icon: Icon, title, body }, i) => {
        const [x, y] = places[i] as [number, number];
        return (
          <div key={title}>
            <span className="grid place-items-center bg-[#fde9d0] text-[#9a5a17]" style={{ ...at(x, y, 33, 33), borderRadius: u(9) }} aria-hidden>
              <Icon style={{ width: u(19), height: u(19) }} />
            </span>
            <h3 className="whitespace-nowrap font-display font-bold" style={{ ...at(x + 42, y + 1), ...type(12.3, 16) }}>
              {title}
            </h3>
            <p className="whitespace-nowrap" style={{ ...at(x + 42, y + 19), ...type(10.4, 14) }}>
              {body}
            </p>
          </div>
        );
      })}
      <Photo {...TRUST.photo} style={{ ...at(787, 1274, 201, 151), borderRadius: `${u(36)} ${u(16)} ${u(30)} ${u(20)}` }} />
    </Band>
  );
}

function ReadyBanner() {
  const { u, at, type, height } = section(1427, 1536);
  return (
    <Band className="bg-[#fcf0e6] text-[#fff6ee]" height={height}>
      <div className="bg-[linear-gradient(100deg,#5c0b1f,#6a1126_55%,#56091d)]" style={{ ...at(17, 1428, 990, 95), borderRadius: u(30) }} aria-hidden />
      <h2 className="whitespace-nowrap font-display font-extrabold tracking-tight" style={{ ...at(59, 1444), ...type(25, 32) }}>
        {BANNER.heading}
      </h2>
      <Sparks style={at(424, 1440, 26, 29)} className="text-[#fbc766]" />
      <p className="whitespace-nowrap" style={{ ...at(60, 1484), ...type(13.8, 20) }}>
        {BANNER.body}
      </p>
      <svg viewBox="0 0 140 90" fill="none" stroke="#e8806c" strokeWidth="2" strokeLinecap="round" style={at(560, 1436, 135, 87)} aria-hidden>
        <path d="M2 87C45 76 92 58 106 38c8-12 6-27-4-28-8-1-12 6-12 12-2-8-9-13-17-9-10 6-2 22 17 27" />
      </svg>
      <Button href="/signup" tone="gold" u={u} style={{ ...at(746, 1455, 212, 47), ...type(14) }}>
        {BANNER.cta}
      </Button>
    </Band>
  );
}

/** The desktop design. */
export function LandingDesktop() {
  return (
    <div className="hidden lg:block">
      <Hero />
      <Highlights />
      <DatingAndFriends />
      <DoMore />
      <Reasons />
      <Trust />
      <ReadyBanner />
    </div>
  );
}
