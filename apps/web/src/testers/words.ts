/**
 * Words that belong to one business and must never reach a player of the other. The testers
 * check every screen against these, so a screen that forgets which business it is showing
 * (a "cup" in an online store, "shipping" in a coffee shop) is caught whatever the screen is.
 */

type Business = "coffee_shop" | "online_store";

const COFFEE_WORDS =
  /\b(coffee|cups?|baristas?|espresso|latte|drinks?|brew\w*|beans?|caf[eé]s?|menu|counter|walk-?ins?|neighbou?rhood|ingredients?|portions?|minutes|opening hours)\b/i;

const STORE_WORDS =
  /\b(shipping|parcels?|marketplace|sales channel|shoppers?|packaging|payment fees?|handmade|carrier|wholesale)\b/i;

/** "Social media shop" is a channel's name and "gift shop" a boutique: neither is a coffee leak. */
const ALLOWED_IN_STORE = /Social media shop|gift shop/gi;
const SHOP = /\bshops?\b/i;

/** The first word on screen that belongs to the OTHER business, or null. */
export function foreignWord(playing: Business, text: string): string | null {
  if (playing === "online_store") {
    const clean = text.replace(ALLOWED_IN_STORE, "");
    return clean.match(COFFEE_WORDS)?.[0] ?? clean.match(SHOP)?.[0] ?? null;
  }
  return text.match(STORE_WORDS)?.[0] ?? null;
}
