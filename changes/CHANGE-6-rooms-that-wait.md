# Change 6: IMCU, Nursery and Isolation do not count yet
Insurance Limit Control. 30 Dec 2026. **PROPOSED. Not in version 7 on GitHub.** Only INP and ICU. Part of six changes: read and build them in this order: 1, 5, 2, 3, 4, 6.

**When:** build it in the test environment when Hussain sends you this file. Users get it only after Hussain has checked the result. This change can go to users alone.

## In one minute
- **Now:** the live app puts IMCU in ICU, and every room that it does not know in INP. So Nursery and Isolation get a night limit that the contract does not name.
- **New:** these rooms are in **no limit**: not in INP and not in ICU.
- **Why:** the claims head answered on 30 December 2026 that a room that is not in the contract gets no category until the insurer confirms it in writing.
- **Tiny example:** ICU on 4 January: room 2,000, laboratory 1,000. IMCU on 5 January: room 1,500, laboratory 500. ICU = 3,000 and 1 night. The 2,000 of IMCU waits.

## The rule
1. The Room Class decides the unit: INP, ICU, or **empty**. Empty = the line waits.
2. IMCU, Nursery and Isolation are **empty**. ICU ISOLATION too: Hussain decided on 30 December 2026 that it is not ICU for now.
3. A line that waits counts **nowhere**: not its night, and not its room, laboratory, medication or any other amount.
4. A Room Class that is not in the list also waits. **It never goes to INP by itself.**
5. The page shows how much waits: number of lines and amount. Nobody may think that the amount is lost.

**Always take out the night and the amounts together.** Only the night out: the average a night is too high. Only the amounts out: it is too low.

## Setting, not code
Table "Map source values", kind "Room class":

| Source value | Counts for |
|---|---|
| ICU, CCU, NICU, PICU | ICU |
| Each ward room that is confirmed | INP |
| IMCU | empty |
| Nursery | empty |
| Isolation | empty |
| ICU ISOLATION | empty |

Use the exact Room Class texts of `ilc_servicelines`. When the insurer confirms a room, an Admin fills "Counts for". All months are then calculated again, and no code changes.

## Which Room Class does a service have?
- Our code reads the Room Class **of the line itself**.
- If the live app gives a service the room of the night of that day, keep it, and use the same room here. Then the night and its services always wait together.

## What to change
| Where | Change |
|---|---|
| Live app | Take IMCU and ICU ISOLATION out of the ICU list. Replace "all other rooms = INP" with the table above. Show the lines that wait |
| `code/` | Nothing. An empty "Counts for" already makes a line wait |

## How to test
| Given | Expected |
|---|---|
| ICU 4 Jan: room 2,000, laboratory 1,000. IMCU 5 Jan: room 1,500, laboratory 500 | ICU 3,000, 1 night. Waiting 2 lines, 2,000 |
| Only Nursery: room 700, laboratory 200 | INP 0, ICU 0, 0 nights. Waiting 2 lines, 900. It is **not** a one-day case |
| A new Room Class that is not in the table | It waits |
| Fill "Counts for" of IMCU with ICU | First row: ICU 5,000, 2 nights. Waiting 0 |
| Package visit, extra charged night in Isolation | The package days are in Packages. The extra night waits |
| Always | INP + ICU + Packages + one-day cases + OPD and ER + waiting = all lines that are not cancelled |

## Still open
| Question | Who answers | Until then |
|---|---|---|
| All Room Class texts, with the number of lines of each | Developer | Do not guess a text |
