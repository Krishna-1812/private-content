// Lists shared by the US card rules.

/** Sellers that aren't the airline or hotel itself ("booked direct" bonuses skip them). */
export const AGGREGATORS = [
  'expedia',
  'hotels_com',
  'booking_com',
  'agoda',
  'airbnb',
  'makemytrip',
  'cleartrip',
  'easemytrip',
];

/**
 * Streaming services that every US issuer's "select streaming" list names. From Amex's
 * Select U.S. Streaming Subscriptions list (americanexpress.com/rewards-info, checked 2026-12-11).
 */
export const STREAMING = [
  'netflix',
  'hulu',
  'disney_plus',
  'hbo_max',
  'peacock',
  'paramount_plus',
  'apple_tv',
  'apple_music',
  'prime_video',
  'spotify',
  'youtube',
  'sirius_xm',
];

/** Superstores and warehouse clubs, which US issuers don't count as supermarkets. */
export const NOT_SUPERMARKETS = ['walmart', 'target', 'costco'];

/** Physical goods bought online (US "online retail"). */
export const ONLINE_RETAIL = ['online_shopping', 'electronics', 'fashion', 'departmental', 'jewellery'];
