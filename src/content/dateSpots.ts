/** Date ideas by city. Public places and easy plans, picked so a first meeting stays relaxed and safe. */
export interface DateSpot {
  name: string;
  area: string;
  kind: "Outdoors" | "Culture" | "Food & drinks" | "Fun";
  note: string;
}

export const CITY_SPOTS: Record<string, DateSpot[]> = {
  lagos: [
    { name: "Lekki Conservation Centre canopy walk", area: "Lekki", kind: "Outdoors", note: "A walk above the trees. Easy to talk, easy to leave." },
    { name: "Freedom Park", area: "Lagos Island", kind: "Culture", note: "Live music, open-air shows and food stalls." },
    { name: "Landmark Beach", area: "Victoria Island", kind: "Outdoors", note: "Sunset by the water with a drink in hand." },
    { name: "Nike Art Gallery", area: "Lekki", kind: "Culture", note: "Five floors of Nigerian art to chat about." },
    { name: "Tarkwa Bay boat trip", area: "Lagos Lagoon", kind: "Fun", note: "A short boat ride to a calm beach." },
  ],
  abuja: [
    { name: "Jabi Lake Park", area: "Jabi", kind: "Outdoors", note: "Lakeside walks, boat rides and snacks." },
    { name: "Millennium Park", area: "Maitama", kind: "Outdoors", note: "Green, quiet and good for a long chat." },
    { name: "Wonderland Amusement Park", area: "Abuja", kind: "Fun", note: "Rides and games to break the ice." },
    { name: "Zuma Rock viewpoint", area: "Madalla", kind: "Outdoors", note: "A short drive for a famous view." },
  ],
  "port harcourt": [
    { name: "Isaac Boro Park", area: "Port Harcourt", kind: "Outdoors", note: "A relaxed city park for a daytime walk." },
    { name: "Port Harcourt Pleasure Park", area: "Port Harcourt", kind: "Fun", note: "Open space, food and games." },
  ],
  ibadan: [
    { name: "Agodi Gardens", area: "Ibadan", kind: "Outdoors", note: "Gardens, a lake and shady corners." },
    { name: "Bower's Tower", area: "Oke Are", kind: "Culture", note: "Climb up for a view of the whole city." },
    { name: "University of Ibadan Zoo", area: "Ibadan", kind: "Fun", note: "A friendly daytime date with plenty to see." },
  ],
  enugu: [
    { name: "Nike Lake Resort", area: "Enugu", kind: "Outdoors", note: "Lakeside, food and a laid-back mood." },
    { name: "Milliken Hill", area: "Enugu", kind: "Outdoors", note: "Cool air and a great view." },
  ],
  kano: [
    { name: "Gidan Makama Museum", area: "Kano", kind: "Culture", note: "Old city history to explore together." },
    { name: "Dala Hill", area: "Kano", kind: "Outdoors", note: "A view over the ancient city." },
  ],
  "benin city": [
    { name: "Benin National Museum", area: "Benin City", kind: "Culture", note: "Famous bronzes and royal history." },
    { name: "Ogba Zoo and Nature Park", area: "Benin City", kind: "Outdoors", note: "A calm park with plenty to see." },
  ],
};

export const ANYWHERE_SPOTS: DateSpot[] = [
  { name: "Suya and games night", area: "Anywhere", kind: "Food & drinks", note: "Grab suya and play ludo or cards." },
  { name: "Coffee and a long walk", area: "Anywhere", kind: "Food & drinks", note: "Simple, cheap and relaxed." },
  { name: "Cinema date", area: "Anywhere", kind: "Fun", note: "Pick a comedy so there's plenty to laugh about." },
  { name: "Live music or open-mic night", area: "Anywhere", kind: "Culture", note: "Find a show in your city and go together." },
];

export function spotsFor(city: string | null | undefined): DateSpot[] {
  const key = (city ?? "").trim().toLowerCase();
  const local = CITY_SPOTS[key] ?? [];
  return [...local, ...ANYWHERE_SPOTS];
}

export const MOODS = ["😎 Chilling", "🎉 Owambe mood", "🔥 Feeling bold", "😴 Low-key", "💬 Wanna talk", "🍗 Hungry", "🏃 Active", "💞 Feeling romantic"] as const;

export interface ShopItem {
  key: string;
  name: string;
  description: string;
  /** Real money, in kobo (₦1 = 100 kobo). Paid through Paystack. */
  priceKobo: number;
}

/** Profile frames, bought once with real money (Paystack) and kept for good. Change prices here. */
export const SHOP_ITEMS: ShopItem[] = [
  { key: "rose", name: "Rose frame", description: "A soft pink ring around your photo.", priceKobo: 50_000 },
  { key: "gold", name: "Gold frame", description: "A golden ring that stands out in Discover.", priceKobo: 100_000 },
  { key: "aurora", name: "Aurora frame", description: "A glowing green and blue ring.", priceKobo: 150_000 },
  { key: "royal", name: "Royal frame", description: "A purple and gold ring fit for a Billionaire.", priceKobo: 300_000 },
];
