# Card pictures ("Which card is it?")

When someone adds a card they can, optionally, pick their bank and card. The
card then shows that card's real picture, like Apple Wallet: the front is the
picture plus a small "•• 4242" tag (the full number while held to reveal); the
back uses the picture's colours. Number, name, expiry and CVV stay in the
details list as before.

- **Suggested inline.** Right under Credit / Debit / … in the editor, the app
  asks "Which bank is it from?" (chips for every bank it has pictures for),
  then shows that bank's cards of the chosen kind as thumbnails ("Which SBI
  card is it?") with a More tile for the full picker. A saved card that has no
  picture shows the same strip on its page, so existing cards can be fixed with
  one tap; picking saves straight away. Code: `src/components/cards/DesignSuggest.tsx`.
- **Bank colours when there's no picture.** A card whose bank the app knows
  (typed as "SBI", "State Bank of India", "Bank of Baroda", "IDFC First", …)
  but whose own picture isn't in the catalogue gets that bank's colours: a
  solid bank colour with two soft accent circles, no gradients. Choosing a
  colour in the style row overrides it (`ownFinish`), and the "Bank colours"
  swatch brings it back. The banks and their colours are in
  `src/features/cards/brands.ts`; search rows and home tiles use them too.

- **Where the pictures come from.** Each is the image the bank publishes on its
  own website (or, where the bank's site blocks downloads, the same official
  image republished on CardMaven, cardmaven.in). The list of sources is
  `scripts/card-art/sources/*.tsv`.
- **Trademarks.** The pictures include the banks' and card networks' logos and
  artwork. That is fine for the friends test version. Before publishing to an
  app store, get each bank's permission or remove this feature.
- **Where they're served.** `public/card-art/<id>.jpg` (640 × 404) and
  `public/card-art/thumb/<id>.jpg` (320 × 202) are part of the web build, so
  the Railway server serves them at `/card-art/…` (cached for a day; a missing
  picture is a 404). The native apps fetch them from `expo.extra.cloudUrl`.
- **Privacy.** The app downloads a picture only when someone picks a card, and
  keeps it inside the encrypted card (about 30 KB), so it shows offline and in
  backups and cloud copies. The download names the card (e.g.
  `idfc-hello-cashback.jpg`), never the person.

## Adding or fixing a card

1. Add a line to the bank's file in `scripts/card-art/sources/`:
   `id<TAB>image URL<TAB>crop hint<TAB>name<TAB>kind<TAB>networks<TAB>bank`.
   The last four columns are only needed for a card that isn't in
   `scripts/card-art/meta.tsv`. Crop hints: empty (the image is just the card),
   `auto` (find the card on a plain background), `L`/`R` (left or right half),
   `box=x0,y0,x1,y1`, `deskew` (a card photographed at an angle: find the
   angle that makes it upright, then trim the edge), and `+rot180`. A tall
   card is turned sideways automatically.
2. Download and crop: `python3 -I scripts/card-art/norm.py scripts/card-art/sources/<bank>.tsv <work>/raw <work>/art`
3. Check them: `python3 -I scripts/card-art/sheet.py <work>/sheet.png <work>/art`
4. Generate: `python3 -I scripts/card-art/gen.py <work>` (with every bank's
   pictures in `<work>/art`). This rewrites `public/card-art/` and
   `src/features/cards/catalog/data.ts`.

Cards I couldn't find a usable official picture for are left out rather than
drawn: SBI BPCL Octane and IRCTC, Amex SmartEarn, YES ACE, OneCard, Federal
Bank's own cards, BOBCARD Easy and Snapdeal, HDFC's generic debit card, Amex
Centurion, Apple Card, Revolut, Monzo, Wise, N26, HSBC, Emirates NBD and
Curve. These show their bank's colours instead.

**Debit cards** (51, December 2026): SBI (Global, Platinum, World, Infinite,
HPCL, IOCL), IDFC FIRST (9), Bank of Baroda (World Opulence, via CardMaven),
ICICI (7), Axis (9), Kotak (7) and IndusInd (12). Not available, so these use
bank colours: Bank of Baroda's other debit cards (its site refuses
downloads), SBI Classic and Gold (no picture on sbi.bank.in), AU (site refuses
downloads), YES BANK (site didn't load), and RBL and Standard Chartered (their
pages only have promotional scenes, not the card). IDFC's pictures are small
(about 280 px wide), because that is the size the bank publishes.
