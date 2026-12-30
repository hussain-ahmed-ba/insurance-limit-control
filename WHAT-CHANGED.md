# What changed: version 7 → version 8 draft

For Akmal. 30 December 2026. **Start here.** Version 8 is a **draft**: build it in the test environment. Users get it only after Hussain has checked the result.

## See the difference

| Open | You see |
|---|---|
| **[Everything that changed](https://github.com/hussain-ahmed-ba/insurance-limit-control/compare/version-7...version-8-draft)** | Old and new, line by line. Red = removed, green = added. Choose "Split" for old on the left and new on the right |
| [Only the code](https://github.com/hussain-ahmed-ba/insurance-limit-control/compare/main...version-8-draft) | The files of `code/` that are different |
| [Version 7, as it was](https://github.com/hussain-ahmed-ba/insurance-limit-control/tree/version-7) | The old version, complete |
| [Version 8 draft](https://github.com/hussain-ahmed-ba/insurance-limit-control/tree/version-8-draft) | The new version, complete. Download it with the button Code, "Download ZIP" |

## A. The calculation of INP and ICU

| # | Rule | Before (version 7) | Now (version 8 draft) | Example | Detail |
|---|---|---|---|---|---|
| 1 | Room night | Found by the Product Classification. Nursing care makes a night too | Only the service "Accommodation" makes a night | Nursing care on the day of discharge: 1 night → 0 | [CHANGE-1](changes/CHANGE-1-room-night.md) |
| 2 | Room charge of 0 | A night | Not a night | Room 0: 1 night → 0 | [CHANGE-5](changes/CHANGE-5-room-line-amount-0.md) |
| 3 | Which line is a package | Service Package ID, which is empty | Product Classification "Packages", or the list of package codes | Package 9,000: in INP → in Packages | [CHANGE-2](changes/CHANGE-2-package-lines.md) |
| 4 | Services of a package visit | Stay in INP or ICU | The package covers all its days. Only a separate charged day counts | Laboratory 400 on a package day: in INP → in Packages | [CHANGE-3](changes/CHANGE-3-package-visits.md) |
| 5 | One-day case | Never found | No package and no charged night | Procedure 2,800: in INP → one-day case | [CHANGE-4](changes/CHANGE-4-one-day-cases.md) |
| 6 | IMCU, Nursery, Isolation, ICU ISOLATION | Live app: IMCU and ICU ISOLATION in ICU, the others in INP | In no limit. The night and all its amounts wait | IMCU 2,000: in ICU → waiting | [CHANGE-6](changes/CHANGE-6-rooms-that-wait.md) |

**CHANGE-3 has a new rule.** If you read it before 30 December, evening, read it again: the other services of the package days are now in Packages, not in INP.

**Not changed:** OPD and ER, the targets (last 3 full months), and medication in INP and ICU (unit price above 500: the full amount is out).

## B. New: six fixed rules

[FIXED-RULES.md](changes/FIXED-RULES.md) has the rules, the numbers that a user may change, the screen and the examples. FR-1, FR-2 and FR-3 can start. FR-4, FR-5 and FR-6 are off.

## C. The code

| File in `code/` | What is different |
|---|---|
| `fixed-rules.js` | **New.** The six rules |
| `engine.js` | `visitsOf`, `extraDay` and `isRoom` are new. `groupOf` and `prepare` are changed |
| `columns.js` | `toLine` finds the room line and the package line, and gives the discharge date |
| `first-rows.js`, `checks.js` | Two new settings: `room_service`, `package_category` |
| `tables.csv` | One new table: Fixed rule |
| `test.js` | More tests. Run `node code/test.js`: 288 of 288 |

**Still version 7:** the prototype, GUIDE.md and the folder `reference/`. If they differ from this page, this page is right.

## Build in this order

1. FR-1, FR-2 and FR-3. They need only OPD and ER.
2. Changes 1 and 6. Each can go to users alone.
3. Changes 5, 2, 3 and 4. They go to users **together**.
4. FR-5 and FR-6, after the changes. FR-4 after the answer of the claims head.

## Please send Hussain

- All Room Class values, with the number of lines of each.
- The number of inpatient medication lines without a Unit Price.
- Your results for the examples in each file.

Is something unclear? Ask Hussain. Do not guess.
