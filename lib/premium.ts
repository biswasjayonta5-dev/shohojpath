import "server-only";

export type PremiumSettings = {
  defaultPrice: number | null;
  bkashNumber: string | null;
  instructions: string | null;
  /** True only when Jayonta has set both a price route and a bKash number. */
  ready: boolean;
};

/** Premium payment settings from site_settings (admin-set, never invented). */
export async function getPremiumSettings(supabase: any): Promise<PremiumSettings> {
  const { data } = await supabase
    .from("site_settings")
    .select("key, value")
    .in("key", ["premium_default_price", "premium_bkash_number", "premium_instructions"]);
  const map = new Map<string, unknown>((data ?? []).map((r: any) => [r.key, r.value]));
  const priceRaw = map.get("premium_default_price");
  const defaultPrice =
    typeof priceRaw === "number" && priceRaw > 0
      ? priceRaw
      : typeof priceRaw === "string" && Number(priceRaw) > 0
        ? Number(priceRaw)
        : null;
  const bkashRaw = map.get("premium_bkash_number");
  const bkashNumber = typeof bkashRaw === "string" && bkashRaw.trim() ? bkashRaw.trim() : null;
  const insRaw = map.get("premium_instructions");
  const instructions = typeof insRaw === "string" && insRaw.trim() ? insRaw.trim() : null;
  return { defaultPrice, bkashNumber, instructions, ready: Boolean(bkashNumber) };
}

/** Effective price: per-book override wins over the default. */
export function premiumPrice(materialPrice: number | string | null | undefined, s: PremiumSettings) {
  const own = materialPrice === null || materialPrice === undefined ? null : Number(materialPrice);
  if (own && own > 0) return own;
  return s.defaultPrice;
}
