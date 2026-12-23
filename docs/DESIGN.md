# Design notes

The details behind the [README](../README.md), for anyone who wants to go deeper.

## What "near" means

Each group has an **anchor region**. Every member must live in the anchor region or one of its direct neighbors (`fixtures/regions.json`). Requiring every member to be next to every other member would be too strict for this map: North Shore and South Shore only connect through Boston.

## The pairing algorithm

`backend/src/pairing/generate.ts`. A pure function: the same input, in any order, gives the same groups.

1. **Group sizes:** as many foursomes as possible, the rest threesomes. The split is worked out again after each group, from the people left.
2. **Women-only members are grouped in their own pool.** If the pool can't split into 3s and 4s (1, 2 or 5 people), the nearest women who chose "any" are brought in. They must be at most two regions away, so they can share an anchor.
3. **Hardest to place first:** the person with the fewest people nearby goes first, so isolated members aren't left until last.
4. **Each group is built around that person.** Every possible anchor and size is tried, and the best is picked by:
   - not leaving a region with an awkward remainder (1, 2 or 5 people);
   - mixing the fewest regions;
   - the largest size.

## When the rules can't all be met

Rules are relaxed in this order. The women-only rule is never relaxed.

1. **Group size:** a pair, still inside one area.
2. **Region:** someone with nobody in their area joins an existing group. In order of preference:
   - a group in their area with room;
   - a group in their area, even if it becomes 5;
   - the nearest group with room;
   - the nearest group.

A women-only member with no women nearby stays alone rather than being grouped with men.

Warnings are worked out from the final groups, so they always match what happened:

| Code | Meaning |
|---|---|
| `small_group` | A group of 2 |
| `large_group` | A group of 5 or more |
| `outside_region` | A member outside their group's area |
| `no_match` | A member alone |
| `preference_ignored` | A women-only preference that can't apply |

**Assumption:** a member who asks for women-only but isn't listed as female is grouped with everyone, with a `preference_ignored` warning. Putting them in a women-only group would break the rule for the women in it. This doesn't happen in the April data.

## April 2027 result

Every rule is met, with no warnings:

| Group | Members | Where they live |
|---|---|---|
| 1 | Lauren, Megan, Priya, Sarah (women only) | Boston, North Shore & South Shore |
| 2 | Brian, Dave, Jess | Metro West & Worcester |
| 3 | Joe, Luke, Sam | Metro West |
| 4 | Jake, Kevin, Matt, Ryan | North Shore |
| 5 | Chris, Danny, Mike, Tom | Boston |
| 6 | Alex, Nicole, Pat, Steve | South Shore |

## Data model

Postgres, plain SQL migrations in `backend/migrations/`. Tables: `regions`, `region_neighbors`, `members`, `pairing_runs`, `groups`, `group_members`, `pairing_warnings`.

- **Nothing is hard-deleted.** Every table has `deleted_at`.
- **Regenerating a month** soft-deletes the previous run (and its groups and warnings) and saves a new one, in one transaction.
- **At most one live run per month,** enforced by a partial unique index. Simultaneous generations are serialized with a Postgres advisory lock.
- **The seed** checks the fixtures first, can be run again safely, and soft-deletes anything removed from the fixtures.

## API

| Method | Path | What it does |
|---|---|---|
| GET | `/api/health` | Liveness check |
| GET | `/api/regions` | Regions with their neighbors |
| GET | `/api/members` | Members (soft-deleted ones left out) |
| POST | `/api/pairings/:month` | Generates the month's groups and returns them (201) |
| GET | `/api/pairings/:month` | The month's live run, or 404 |
| GET | `/api/pairings/:month/history` | Every run for the month, newest first, including soft-deleted ones |

Errors are JSON: `{ "error": { "code", "message" } }`. The codes are `invalid_month` (400), `not_found` (404) and `internal` (500, without internal details).

## Frontend

React, Vite, Tailwind and shadcn/ui, with TanStack Query for data. The API's response types live in `backend/src/api-types.ts` and the frontend imports them as types only, so the two can't drift apart.

- **Foursomes tab:** group cards, with Generate (or Regenerate, after a confirmation) and a banner listing any relaxed rules.
- **Members tab:** filters by region and preference, and each member's group for the selected month.
- **The URL keeps the month and the tab** (`?month=2027-04&tab=members`).

## Tests

- **Backend:**
  - unit tests for each rule and each messy case;
  - a randomized test over 300 generated inputs;
  - API and database tests against a real Postgres test database. They refuse to run against any database whose name doesn't contain `_test`.
- **Frontend:** Vitest and Testing Library, with the API mocked.
