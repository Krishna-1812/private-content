# Which card? (the card advisor)

Home → **Which card?** tells you which of your cards gives back the most for a spend, such as "₹1,000 of tickets at PVR". It covers points, cashback, offers, partner sites, fuel surcharge waivers and foreign currency fees.

## Using it

- **Pick it**: tap a "Try" example ("PVR tickets ₹1,000", "Swiggy ₹600"…) or a category tile, then set the amount, the shop, online or in a shop, foreign currency and UPI. This works without AI.
- **Type it**: with AI on (Settings → AI assistant), write the question in your own words. AI only reads the question into a spend (amount, category, shop). It doesn't pick the card.
- **The answer**: the best card is shown with its picture and what you get back in rupees or dollars. Below it are the rest of your cards, ranked. "Up to" shows the value with the best realistic redemption, such as SmartBuy or airline miles. The ranking uses the usual value.
- **How it's worked out**: each step, for example "Second movie ticket free on District, ₹200 off", "Base rate 4 per ₹200, 16 points", "16 points at ₹0.20 each". It also shows caps, other ways to pay with that card, and the bank's own page.
- **Card benefits**: what points are worth, how the card earns, its offers, what earns nothing, fees, perks, milestones and sources.
- Cards saved without "Which card is it?" are listed with a link to pick the card. A few cards aren't in the advisor yet (see Coverage).

## How the answer is worked out

`src/features/advisor/calc.ts` is the whole engine. It is plain code, with no AI and no network. For each card it:

1. Lists the ways to pay: directly at the shop, at a partner seller (for example District for PVR tickets), or through the bank's portal (SmartBuy, Amazon Pay…). Only routes that make sense for the spend are listed.
2. Applies the card's rules to each route: category and merchant rates, accelerated portals, offers, exclusions (fuel, rent, wallets…), monthly caps and minimums.
3. Turns points into money: **usual** is the plain redemption the bank publishes, and **best** is the best realistic one.
4. Adds the fuel surcharge waiver, and takes off the foreign currency markup when you pay abroad.
5. Keeps the best route per card and ranks cards by usual value. Ties are labelled "Tied with".

Cards in another currency (a US card when you ask in rupees) are left out of the ranking and listed below it.

## The rules

- Researched by hand from each bank's own pages (product page, MITC, rewards T&Cs, offer pages), with links kept in each card's `sources`. Third-party blogs were only used to find the official page.
- Source: `scripts/card-rules/banks/*.mjs`, one file per bank, plus `taxonomy.mjs` (27 categories, 110 merchants, 28 portals).
- Build: `node scripts/card-rules/build.mjs` writes `public/card-rules.json` (about 190 KB). It checks every card against the taxonomy. The file's `built` date only changes when its content does.
- The app ships with a copy, keeps the newest copy it has seen on the phone, and every 6 hours checks `/card-rules.json` on the server. To update rules for everyone, edit the bank file, rebuild, commit and deploy. Apps pick up the new file without an app update.
- Each card shows "Rules checked <date>": the day its rules were last checked against the bank.

## What is sent to AI

Only the typed question, plus the list of categories and shops so the AI picks from them. Nothing from the vault is sent: no card names, numbers or which cards you have. The ranking is done on the phone. Picking a spend by hand sends nothing. AI use goes through the same opt-in, model and `/admin` spend counter as Smart scan and Ask My Wallet (`docs/AI.md`). The endpoint is `POST /api/ai/spend`, with low effort and a structured output limited to the taxonomy.

## Coverage

132 cards: 108 Indian, 22 US and 2 UK, from 20 banks.

**Not in the advisor yet** (their published reward terms couldn't be confirmed from the bank): Axis Reserve, Axis Samsung Infinite, Axis Shoppers Stop, Kotak Private, Kotak Wealth Signature, IDFC FIRST Private, AU Xcite, YES Marquee, YES Reserv, YES Elite+ (YES Bank's site was down during research), IndusInd Aura Edge, Celesta, Crest and Indulge.

**Estimates and assumptions**, also written in each card's notes:

- Point values the bank doesn't publish are estimates: IndiGo BluChips, Avios, EazyDiner points and Marriott points.
- Amex Green and Citi Custom Cash are no longer offered to new applicants, so they use their last published rates.
- Cards where you choose your bonus category (BofA Customized Cash, Citi Custom Cash) assume the spend is in the chosen or top category.
- Day-of-week offers assume a weekday. Tiered cards assume the first slab.
- Bank of America's current page lists Customized Cash with no foreign transaction fee, but older card agreements show 3%. The advisor uses 0% and its notes say to check your own card.
- 28 cards don't have fee details; their benefits sheet has no Fees section.

## Tests

- `src/features/advisor/__tests__/calc.test.ts`: the engine against hand-worked cases from the banks' examples: caps, exclusions, portals, offers, ties and forex.
- `src/features/advisor/__tests__/app.test.ts`: wallet matching, reading spends, money formatting, presets, PVR ₹1,000 end to end, and the rules cache (newer wins, broken copies ignored, offline).
- `server/test/api.test.ts`: `/api/ai/spend` (validation, request shape, the taxonomy in the schema, usage logged).
