/**
 * The gifts a member can give: every free gift in the catalogue, with how many
 * are left. A used-up gift stays in the list (shown as unavailable) rather than
 * disappearing.
 */
export function giftStock<G extends { id: string; available: boolean; weeklyAllowance: number }>(
  catalogue: readonly G[],
  owned: readonly { quantity: number; gift: { id: string } }[],
): { gift: G; quantity: number }[] {
  const left = new Map(owned.map((o) => [o.gift.id, o.quantity]));
  return catalogue
    .filter((g) => g.available && (g.weeklyAllowance > 0 || left.has(g.id)))
    .map((gift) => ({ gift, quantity: left.get(gift.id) ?? 0 }));
}

export function leftLabel(quantity: number): string {
  return quantity > 0 ? `${quantity} left` : "None left";
}
