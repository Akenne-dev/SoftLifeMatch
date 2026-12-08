/**
 * Nigerian event cities, matching the event_cities table. Used to file an event under the city it
 * actually takes place in (from its address), not just the city that was searched.
 */
export const NIGERIAN_CITIES: { name: string; state: string; aliases?: string[] }[] = [
  { name: "Lagos", state: "Lagos", aliases: ["lekki", "ikeja", "victoria island", "ikoyi", "yaba", "surulere", "ajah", "lagos island"] },
  { name: "Ibadan", state: "Oyo" },
  { name: "Abuja", state: "FCT", aliases: ["fct", "garki", "wuse", "maitama", "jabi", "gwarinpa"] },
  { name: "Port Harcourt", state: "Rivers" },
  { name: "Benin City", state: "Edo", aliases: ["benin"] },
  { name: "Enugu", state: "Enugu" },
  { name: "Kano", state: "Kano" },
  { name: "Kaduna", state: "Kaduna" },
  { name: "Abeokuta", state: "Ogun" },
  { name: "Owerri", state: "Imo" },
  { name: "Uyo", state: "Akwa Ibom" },
  { name: "Calabar", state: "Cross River" },
  { name: "Jos", state: "Plateau" },
  { name: "Ilorin", state: "Kwara" },
  { name: "Warri", state: "Delta" },
  { name: "Asaba", state: "Delta" },
  { name: "Akure", state: "Ondo" },
  { name: "Osogbo", state: "Osun" },
  { name: "Ado-Ekiti", state: "Ekiti", aliases: ["ado ekiti"] },
  { name: "Awka", state: "Anambra" },
  { name: "Onitsha", state: "Anambra" },
  { name: "Umuahia", state: "Abia" },
  { name: "Aba", state: "Abia" },
  { name: "Abakaliki", state: "Ebonyi" },
  { name: "Yenagoa", state: "Bayelsa" },
  { name: "Makurdi", state: "Benue" },
  { name: "Lokoja", state: "Kogi" },
  { name: "Lafia", state: "Nasarawa" },
  { name: "Minna", state: "Niger" },
  { name: "Sokoto", state: "Sokoto" },
  { name: "Birnin Kebbi", state: "Kebbi" },
  { name: "Gusau", state: "Zamfara" },
  { name: "Katsina", state: "Katsina" },
  { name: "Dutse", state: "Jigawa" },
  { name: "Bauchi", state: "Bauchi" },
  { name: "Gombe", state: "Gombe" },
  { name: "Yola", state: "Adamawa" },
  { name: "Jalingo", state: "Taraba" },
  { name: "Maiduguri", state: "Borno" },
  { name: "Damaturu", state: "Yobe" },
];

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * The city an event really happens in, judged from its address (and then its title).
 * Falls back to the city that was searched.
 */
export function cityFromText(address: string[] | undefined, title: string | undefined, searched: { name: string; state: string | null }): { name: string; state: string | null } {
  for (const text of [(address ?? []).join(", "), title ?? ""]) {
    if (!text) continue;
    const lower = text.toLowerCase();
    // The searched city wins when it is mentioned, so "Lagos" listings mentioning other places stay put.
    const order = [...NIGERIAN_CITIES].sort((a, b) => (a.name === searched.name ? -1 : b.name === searched.name ? 1 : 0));
    for (const c of order) {
      const names = [c.name, ...(c.aliases ?? [])];
      if (names.some((n) => new RegExp(`\\b${escape(n.toLowerCase())}\\b`).test(lower))) return { name: c.name, state: c.state };
    }
  }
  return searched;
}

/** Runs async work a few at a time, so a big sweep doesn't flood the provider. */
export async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<PromiseSettledResult<R>[]> {
  const out: PromiseSettledResult<R>[] = new Array(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const i = next++;
      try {
        out[i] = { status: "fulfilled", value: await fn(items[i]!) };
      } catch (reason) {
        out[i] = { status: "rejected", reason };
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}
