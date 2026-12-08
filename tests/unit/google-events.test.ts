import { describe, expect, it } from "vitest";
import { parseEventWhen, toNormalized } from "@/server/services/events/googleEvents";
import { cityFromText } from "@/server/services/events/cities";
import { eventbriteCities, eventbriteToNormalized } from "@/server/services/events/eventbrite";

// 8 December 2026, 10:00 in Lagos.
const NOW = new Date("2026-12-08T09:00:00Z");
const lagos = (iso: string) => new Date(`${iso}+01:00`).toISOString();

describe("Google Events times", () => {
  it("reads a date with a time, in Lagos time", () => {
    const t = parseEventWhen("Sat, Dec 12, 8:30 PM", "Dec 12", NOW)!;
    expect(t.startsAt.toISOString()).toBe(lagos("2026-12-12T20:30:00"));
    expect(t.endsAt).toBeNull();
  });

  it("reads a same-day range where only the end says PM", () => {
    const t = parseEventWhen("Sat, Dec 12, 8 – 11 PM", undefined, NOW)!;
    expect(t.startsAt.toISOString()).toBe(lagos("2026-12-12T20:00:00"));
    expect(t.endsAt!.toISOString()).toBe(lagos("2026-12-12T23:00:00"));
  });

  it("reads a range that ends after midnight on another day", () => {
    const t = parseEventWhen("Fri, Dec 11, 9 PM – Sat, Dec 12, 4 AM", undefined, NOW)!;
    expect(t.startsAt.toISOString()).toBe(lagos("2026-12-11T21:00:00"));
    expect(t.endsAt!.toISOString()).toBe(lagos("2026-12-12T04:00:00"));
  });

  it("reads a multi-day festival and puts a January date in next year", () => {
    const t = parseEventWhen("Dec 26 – 28", undefined, NOW)!;
    expect(t.startsAt.toISOString().slice(0, 10)).toBe("2026-12-26");
    expect(t.endsAt!.toISOString().slice(0, 10)).toBe("2026-12-28");
    expect(parseEventWhen("Jan 3, 6 PM", undefined, NOW)!.startsAt.toISOString()).toBe(lagos("2027-01-03T18:00:00"));
  });

  it("understands today and tomorrow, and gives up on nonsense", () => {
    expect(parseEventWhen("Tomorrow, 7 PM", undefined, NOW)!.startsAt.toISOString()).toBe(lagos("2026-12-09T19:00:00"));
    expect(parseEventWhen("Coming soon", undefined, NOW)).toBeNull();
  });
});

describe("Google Events listings", () => {
  it("keeps venue, tickets and a category, and skips past events", () => {
    const e = toNormalized(
      {
        title: "Afrobeats Live Concert",
        date: { start_date: "Dec 19", when: "Sat, Dec 19, 7 PM" },
        address: ["Eko Convention Centre", "Victoria Island, Lagos"],
        ticket_info: [{ source: "tix.africa", link: "https://tix.africa/e/1", link_type: "tickets" }],
        thumbnail: "https://example.com/t.jpg",
      },
      { name: "Lagos", state: "Lagos" },
      NOW,
    )!;
    expect(e).toMatchObject({ provider: "GOOGLE_EVENTS", city: "Lagos", venueName: "Eko Convention Centre", areaLabel: "Victoria Island, Lagos", categorySlug: "concerts", ticketUrl: "https://tix.africa/e/1", organiserName: "tix.africa" });
    expect(toNormalized({ title: "Old show", date: { when: "Dec 1, 7 PM" } }, { name: "Lagos", state: "Lagos" }, NOW)).toBeNull();
  });
});

describe("Eventbrite listings", () => {
  it("reads date, time, naira price and category, and skips online or past events", () => {
    const e = eventbriteToNormalized(
      {
        title: "Lagos Tech Mixer",
        link: "https://www.eventbrite.com/e/lagos-tech-mixer-tickets-123",
        event_id: "123",
        start_date: "2026-12-19",
        start_time: "18:30",
        end_time: "21:00",
        address: ["Landmark Centre", "Victoria Island, Lagos"],
        venue: { name: "Landmark Centre" },
        price: "5,000.00 NGN",
        extracted_price: 5000,
        currency: "NGN",
        category: "Science & Technology",
      },
      { name: "Lagos", state: "Lagos" },
      NOW,
    )!;
    expect(e).toMatchObject({ provider: "EVENTBRITE", providerEventId: "123", venueName: "Landmark Centre", categorySlug: "networking", priceKobo: 500_000, isFree: null });
    expect(e.startsAt.toISOString()).toBe(lagos("2026-12-19T18:30:00"));
    expect(e.endsAt!.toISOString()).toBe(lagos("2026-12-19T21:00:00"));
    expect(eventbriteToNormalized({ title: "Webinar", online: true, start_date: "2026-12-19" }, { name: "Lagos", state: "Lagos" }, NOW)).toBeNull();
    expect(eventbriteToNormalized({ title: "Old", start_date: "2026-12-01" }, { name: "Lagos", state: "Lagos" }, NOW)).toBeNull();
    expect(eventbriteToNormalized({ title: "Free Yoga", start_date: "2026-12-20", price: "Free", extracted_price: 0 }, { name: "Lagos", state: "Lagos" }, NOW)).toMatchObject({ isFree: true, priceKobo: 0 });
  });

  it("takes the big cities in turn, or all of them in a full sweep", () => {
    const a = eventbriteCities(new Date("2026-12-08T09:00:00Z")).map((c) => c.name);
    const b = eventbriteCities(new Date("2026-12-09T09:00:00Z")).map((c) => c.name);
    expect(a).toHaveLength(1);
    expect(a[0]).not.toBe(b[0]);
    expect(eventbriteCities(NOW, true).map((c) => c.name)).toEqual(expect.arrayContaining(["Lagos", "Abuja", "Port Harcourt", "Ibadan"]));
  });
});

describe("filing events under the right city", () => {
  it("uses the address first, then the title, then the city that was searched", () => {
    const lagos = { name: "Lagos", state: "Lagos" };
    expect(cityFromText(["Agodi Gardens", "Ibadan, Oyo"], "Book reading", lagos)).toEqual({ name: "Ibadan", state: "Oyo" });
    expect(cityFromText([], "A Christmas Wahala – Ibadan Book Reading", lagos)).toEqual({ name: "Ibadan", state: "Oyo" });
    expect(cityFromText(["Landmark Centre", "Victoria Island"], "Pottery", { name: "Abuja", state: "FCT" })).toEqual({ name: "Lagos", state: "Lagos" });
    expect(cityFromText(["Somewhere"], "Party", lagos)).toEqual(lagos);
    expect(cityFromText(["Ogun State Stadium, Abeokuta"], "Match", lagos)).toEqual({ name: "Abeokuta", state: "Ogun" });
  });
});
