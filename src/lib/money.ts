/** Client-safe naira formatting (amounts are stored as integer kobo). */
export function formatKoboClient(kobo: number, currency = "NGN"): string {
  return new Intl.NumberFormat("en-NG", { style: "currency", currency, maximumFractionDigits: 0 }).format(kobo / 100);
}
