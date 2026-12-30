# Five changes for INP and ICU

For Akmal. 30 December 2026. **PROPOSED.** These changes are **not** in the folder `code/` or in the prototype: both are still version 7. OPD and ER do not change.

**When:** start only after Hussain says "go".

## Why

In version 7, some nights and some amounts are counted in the wrong place. Nights that nobody charged make the limit total too big. Package amounts and day cases make the average a night too high.

## The five changes, in the order to build

| Build | File | Today, version 7 | New | Must the claims head confirm it? |
|---|---|---|---|---|
| 1 | [CHANGE-1, room night](CHANGE-1-room-night.md) | A room night is found by the Product Classification. Nursing care has the same one, so it makes a night too | Only the service "Accommodation" makes a night | No |
| 2 | [CHANGE-5, room line with amount 0](CHANGE-5-room-line-amount-0.md) | A room line with amount 0 is a night | Only a room line with Company Share above 0 is a night | **Yes** |
| 3 | [CHANGE-2, package lines](CHANGE-2-package-lines.md) | A package is found by Service Package ID, but this column is empty | A package is found by the Product Classification "Packages", or by a list of package codes | No |
| 4 | [CHANGE-3, package visits](CHANGE-3-package-visits.md) | Each line is looked at alone | The whole visit is looked at. The package is outside the limit. An extra charged night is inside | **Yes** |
| 5 | [CHANGE-4, one-day cases](CHANGE-4-one-day-cases.md) | It waits for a visit type that Dotcare does not send | No package and no charged night = one-day case, outside the limit | **Yes** |

## Where does a line go, after all five?

| The visit has a package? | The visit has a charged night? | Package line | Other lines |
|---|---|---|---|
| Yes | Yes | Packages, no limit | INP or ICU |
| Yes | No | Packages, no limit | Packages, no limit |
| No | Yes | – | INP or ICU |
| No | No | – | One-day case, no limit |

## What can go to users

- **CHANGE-1 can go alone.**
- **CHANGE-5, 2, 3 and 4 go together,** after Hussain writes that the claims head confirmed them. A part of them alone gives a wrong Used %.

## Check your result after each step

The same invented lines are used in all five files. INP, limit 5,000 a night.

| After | INP nights | INP counted | Used % | Packages | One-day cases |
|---|---|---|---|---|---|
| Version 7 | 7 | 24,950 | 71.3% | 0 | 0 |
| + CHANGE-1 | 6 | 24,950 | 83.2% | 0 | 0 |
| + CHANGE-5 | 3 | 24,950 | 166.3% | 0 | 0 |
| + CHANGE-2 | 3 | 8,950 | 59.7% | 2 cases, 16,000 | 0 |
| + CHANGE-3 | 3 | 8,650 | 57.7% | 2 cases, 16,300 | 0 |
| + CHANGE-4 | 3 | 5,650 | **37.7%** | 2 cases, 16,300 | 1 case, 3,000 |

ICU is the same in every step: 2 nights, 10,000, 80.6%.

## Please send Hussain

1. The logical names of Service Name, Room Class, Quantity, Product Classification and Visit ID in `ilc_servicelines`.
2. The list of all Room Class values.
3. The number of Accommodation lines with an empty Company Share.

Each file has the rule, the columns, the steps, an example, the code before and after, the special cases and the tests. Is something unclear? Ask Hussain. Do not guess.
