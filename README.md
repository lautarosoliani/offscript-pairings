# Offscript pairings

Generates and shows each month's foursomes for Offscript Golf Club, from the data in `fixtures/`.

## How to run

Needs Node 22+ and Docker.

```sh
npm install
npm run db:up          # Postgres in Docker (port 5433)
npm run seed           # checks and loads fixtures/
npm run dev:backend    # API on :3000
npm run dev:frontend   # app on http://localhost:5173 (in a second terminal)
npm test               # all tests (needs the database running)
```

Open the app and click **Generate groups**.

## Approach

A pure, deterministic algorithm builds the groups. It places the hardest-to-place member first, keeping everyone in a group within one region or its direct neighbors. An Express + Postgres API saves each month's run, and a React app shows the groups.

**The messy data, and what I decided:**

- **22 people don't split into foursomes** → four foursomes and two threesomes. Nobody's left out.
- **The four women-only members live in three regions** → one women-only foursome. All three regions border Boston, so everyone is still near each other.
- **Dave is the only member in Worcester** → he plays with Metro West, Worcester's neighbor.
- **Jake has no handicap** → shown as "—", never treated as 0.
- **Future months might not fit the rules** → everyone is still placed. Group size gives way first, then region; women-only never does. Each compromise shows as a warning in the app.

With the April data every rule is met, with no warnings. More detail is in [docs/DESIGN.md](docs/DESIGN.md).

## Tradeoffs

- **Greedy, not optimal.** It's fast, predictable and easy to explain, but it doesn't guarantee the best possible grouping. A randomized test over 300 inputs checks that the rules always hold.
- **No per-month sign-ups.** Every member is grouped each month; real sign-ups would need their own table.
- **Plain SQL, no ORM.** The schema is small enough that plain queries are easier to read.
- **Nothing is deleted.** Regenerating keeps the old run as history (soft delete).
- **Tests use a real Postgres** instead of mocks, so they need Docker.
- **Extras beyond the brief:** run history, the warnings banner, and a Members tab with filters. Each is small, and the warnings make the messy-data decisions visible.

## What the AI got wrong

The full AI chat history is in [docs/ai-chat-history.txt](docs/ai-chat-history.txt).


- **Wrote three wrong tests** for edge cases. The algorithm was right; the tests weren't.
- **A scripted edit broke a test file.** The typecheck caught it.
- **Dismissed a focus ring on the tabs** as a screenshot timing glitch. It was a real bug, and I spotted it in a later screenshot.
- **An earlier layout fix caused a new layout shift** when a dropdown opened. I spotted it, and it's fixed.
- **A cancelled end-to-end check left the dev database stopped**, with a second database running. It was cleaned up afterwards.

## Unfinished

- No CI workflow.
- No end-to-end browser tests in the repo. The app was checked manually in Chrome.
- No sign-in or admin roles: anyone with the app can regenerate a month.
- Mobile layouts weren't specifically tested.
