# AI assistant (Smart scan, Ask My Wallet and Which card?)

Optional helpers, on Claude Sonnet 5.5, for the friends test version:

- **Smart scan** (Add document → Smart scan): photograph an ID, insurance card, prescription or bill. AI picks the document type and fills in the editor. Nothing is saved until the person checks it and taps Save; the photo is attached to the document, encrypted, as usual.
- **Which card?** (Home → Which card?): type a spend like “₹1,000 of PVR tickets”. AI only reads it into an amount, category and shop; the phone works out the best card (`docs/CARD_ADVISOR.md`). Without AI, the spend is picked by hand.
- **Ask My Wallet** (Home → Ask My Wallet, or from Search): questions like “When does my passport expire?” Answers come with buttons that open the item, and hidden values (passwords, card numbers…) appear as a locked chip the phone reveals itself.

## Turn it on (you, once)

1. Create an API key at [console.anthropic.com](https://console.anthropic.com) → **API Keys**. Add a payment method and, to be safe, a monthly spend limit under **Limits**.
2. In Railway → the app service → **Variables**, add `ANTHROPIC_API_KEY` with that key. Railway redeploys by itself.
3. The key stays on the server. Apps never see it; they call `/api/ai/*` with their Google sign-in.

Without the variable, the AI screens say “AI isn’t set up on the My Wallet server yet.”

## Friends

Settings → **AI assistant** → read what gets sent → **Turn on with Google** (or **Turn on AI** if their cloud copy is already on, which reuses that sign-in). It's per vault: a decoy vault doesn't show the real vault's AI account. They can turn it off from the same screen.

Native apps need `"cloudUrl"` in `app.json` (`expo.extra`), as for the cloud copy.

## What is sent, and what isn't

| | Sent to AI | Never sent |
|---|---|---|
| Smart scan | the photo(s) the person chooses, the list of document types | anything from the vault |
| Which card? | the typed question, the list of categories and shops | which cards you have, anything from the vault |
| Ask My Wallet | the question, and what the phone looks up: names, dates, notes, last four digits, IFSC, blood group… | passwords, PINs, CVVs, full card / account / ID numbers, recovery words and backup codes, notes on passwords |

Ask My Wallet's tools (`search_vault`, `list_section`, `get_item`, `upcoming_expiries`) run **on the phone** over the unlocked vault (`src/features/ai/vaultTools.ts`). Anything the app hides behind press-and-hold goes out as `[hidden]`; the AI writes `[[secret:ID:FIELD]]` and the phone shows the value. The conversation lives in memory and is dropped when the vault locks.

The server passes each request to Claude and keeps nothing of it: it stores only token counts per person (`ai_usage`), which `/admin` shows as an estimated spend (Sonnet 5.5 list prices; the Anthropic Console has the real bill).

## Cost

Roughly half a cent per Smart scan, well under a cent per Which card? question, and a cent or two per Ask question (a question takes two or three AI calls while it looks things up). There's no spending cap in the app, by choice; the server only slows down anyone making more than 40 AI calls a minute, to stop an app stuck in a loop. Set a limit in the Anthropic Console if you want a hard cap.

## Under the hood

- `server/src/ai.ts`: Claude calls (structured output for Smart scan, tools for Ask), server-side fallback on a refusal, usage logging.
- `server/src/api.ts`: `/api/ai/consent`, `/api/ai/scan`, `/api/ai/ask`, `/api/ai/spend`; AI requires a Google sign-in and the person's AI opt-in.
- `src/features/ai/`: sign-in per vault, the Ask loop, on-phone tools, Smart scan.
- Tests: `server/test/api.test.ts` (opt-in, request shape, nothing stored but counts) and `src/features/ai/__tests__/vaultTools.test.ts` (no secret ever leaves the tools).
