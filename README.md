# Offscript pairings

Generates and displays this month's foursomes for Offscript Golf Club from the data in `fixtures/`.

## How to run

_To be filled in once the backend and frontend exist._

## Approach

### What "near" means

A group has an **anchor region**. Every member of the group must be in the anchor region or in one of its direct neighbors (`fixtures/regions.json`). Requiring every member to be adjacent to every other member would be too strict for this map: North Shore and South Shore connect only through Boston.

### Decisions on the messy data

| # | Case | Decision | Why |
|---|------|----------|-----|
| 1 | 22 members don't divide into foursomes | Use as many foursomes as possible and fill the rest with threesomes. For 22 members that's 4×4 + 2×3. Never a group of 1 or 2. | Nobody is left out, and threesomes are normal in golf. A group of 2 isn't really a group. |
| 2 | The four `women_only` members (Priya, Lauren, Sarah, Megan) are spread across Boston, North Shore and South Shore | Put them in one women-only foursome anchored on Boston. | Everyone is in Boston or one of its neighbors, so the region rule is met. Splitting them and filling in with women set to `any` (Nicole, Jess) leads to groups whose regions aren't adjacent. |
| 3 | Dave is the only member in Worcester | Group him with Metro West, Worcester's only neighbor. | This is a normal neighbor placement, not a rule break, so it doesn't need a warning. |
| 4 | Jake has `handicap: null` | Keep it as `null`, show "—" in the UI, and leave it out of anything that uses handicaps. | Handicap isn't a pairing rule, so making up a value would show data that isn't real. |
| 5 | Rules can conflict (a future month might have no valid grouping) | Always place everyone. When stuck, relax rules in a fixed order: exact group size first, then region. The women-only rule is never relaxed. Each relaxation comes back as a warning that the UI displays. | Rule 4 ("everyone gets placed") comes first, and the organizer can see exactly what was compromised. |

### The pairing algorithm

Lives in `backend/src/pairing/generate.ts`. It's a pure function, and the same input in any order gives the same groups.

1. **Group sizes:** as many foursomes as possible, the rest threesomes. The split is worked out again after each group, from the people left.
2. **Women-only members are grouped in their own pool.** If the pool can't split into 3s and 4s (1, 2 or 5 people), the nearest women who chose `any` are brought in. They must be at most two hops away, so they can share an anchor.
3. **Hardest to place first:** the person with the fewest people nearby is placed first, so isolated members aren't left until last.
4. **Each group is built around that person.** Every anchor (their region or a neighbor) and every planned size is tried, and the best is picked by:
   - not leaving a region with an awkward remainder (1, 2 or 5);
   - fewest regions mixed;
   - largest size.

### When the rules can't all be met (case 5)

Rules are relaxed in this order, and the women-only rule is never relaxed:

1. **Group size:** a pair, still inside one area.
2. **Region:** someone with nobody in their area is added to an existing group. In order of preference:
   - a group in their area with room;
   - a group in their area, even if it becomes 5;
   - the nearest group with room;
   - the nearest group.

   A women-only member with no women nearby stays in a group of one rather than being grouped with men.

Warnings are worked out from the final groups, not tracked along the way, so they always match what happened:

| Code | Meaning |
|---|---|
| `small_group` | A group of 2 |
| `large_group` | A group of 5 or more |
| `outside_region` | A member outside their group's area |
| `no_match` | A member alone |
| `preference_ignored` | A women-only preference that can't apply |

**Assumption:** a member who asks for women-only but isn't listed as female is grouped with everyone, with a `preference_ignored` warning. Putting them in a women-only group would break the rule for the women in it. This doesn't happen in the April data.

### Regenerating a month

Pairing runs are never hard-deleted. Generating a month that already has a run soft-deletes the previous run (it gets a `deleted_at` timestamp) and saves a new one. The API serves the latest run that isn't deleted, and older runs stay in the database as history. Every table follows the same soft-delete rule.

With these decisions, the April 2027 data meets every rule with no warnings:

| Group | Members | Regions |
|---|---|---|
| 1 | Priya, Lauren, Sarah, Megan | Boston, North Shore, South Shore (women only) |
| 2 | Mike, Danny, Chris, Tom | Boston |
| 3 | Kevin, Matt, Jake, Ryan | North Shore |
| 4 | Nicole, Pat, Steve, Alex | South Shore |
| 5–6 | Brian, Jess, Luke, Sam, Joe, Dave (two threesomes) | Metro West, plus Dave from Worcester |

## Tradeoffs

_To be filled in._

## What the AI got wrong

- **Three wrong tests for conflict cases (iteration 4).** The algorithm was right in each case; the tests were caught and fixed.
  - One assumed a member two regions away couldn't be grouped. Under our definition of "near" they can, through an anchor between them.
  - One assumed a member was isolated when the normal path could already place them.
  - One expected groups in a fixed order.
- **A scripted edit broke a test file.** It removed a test but left part of it behind, and the typecheck caught it.

## Unfinished

_To be filled in._
