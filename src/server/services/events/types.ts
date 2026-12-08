/**
 * The one shape every event provider is turned into. Providers are replaceable: the Activities page
 * and the database only ever see this.
 */
export interface NormalizedEvent {
  provider: string;
  providerEventId: string;
  title: string;
  description?: string | null;
  /** Matches an activity category slug (food, concerts, nightlife, travel, fitness ...). */
  categorySlug?: string | null;
  imageUrl?: string | null;
  startsAt: Date;
  endsAt?: Date | null;
  city: string;
  state?: string | null;
  countryCode?: string;
  venueName?: string | null;
  areaLabel?: string | null;
  isFree?: boolean | null;
  /** Lowest ticket price in kobo (naira × 100). */
  priceKobo?: number | null;
  currency?: string;
  eventUrl?: string | null;
  ticketUrl?: string | null;
  organiserName?: string | null;
  status?: "SCHEDULED" | "CANCELLED";
  /** The provider's original record, kept for troubleshooting. */
  raw?: unknown;
}

export interface EventProvider {
  /** Stored on every event, e.g. "MANUAL" or the provider's name. */
  name: string;
  /** Shown beside the event so people know where it came from. */
  label: string;
  /** False when credentials or an agreement are missing. Such a provider is never called. */
  configured(): boolean;
  /** Why it isn't configured, for the admin screen. */
  help: string;
  /** Fetches upcoming events for the given cities. Must not scrape: only an authorised API. */
  fetchEvents(cities: { slug: string; name: string; state: string | null }[], opts?: { sweep?: boolean }): Promise<NormalizedEvent[]>;
}
