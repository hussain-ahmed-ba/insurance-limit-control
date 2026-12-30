# Six changes for INP and ICU

For Akmal. 30 December 2026. **PROPOSED.** On the main page of this repository the folder `code/` is still version 7. **The new code is in the branch [version-8-draft](https://github.com/hussain-ahmed-ba/insurance-limit-control/tree/version-8-draft/code).** The prototype is still version 7. OPD and ER do not change.

**When:** build them in the test environment when Hussain sends you these files.

## Why

In version 7, some nights and some amounts are counted in the wrong place. Nights that nobody charged make the limit total too big. Package amounts and day cases make the average a night too high.

## The six changes, in the order to build

| Build | File | Today, version 7 | New | Source |
|---|---|---|---|---|
| 1 | [CHANGE-1, room night](CHANGE-1-room-night.md) | A room night is found by the Product Classification. Nursing care has the same one, so it makes a night too | Only the service "Accommodation" makes a night | Our data |
| 2 | [CHANGE-5, room line with amount 0](CHANGE-5-room-line-amount-0.md) | A room line with amount 0 is a night | Only a room line with Company Share above 0 is a night | Claims head, confirmed 30 Dec |
| 3 | [CHANGE-2, package lines](CHANGE-2-package-lines.md) | A package is found by Service Package ID, but this column is empty | A package is found by the Product Classification "Packages", or by a list of package codes | Our data |
| 4 | [CHANGE-3, package visits](CHANGE-3-package-visits.md) **new text** | Each line is looked at alone | The package covers all its days and services. Only a separate charged day is in the night limit | Claims head, answered 30 Dec |
| 5 | [CHANGE-4, one-day cases](CHANGE-4-one-day-cases.md) | It waits for a visit type that Dotcare does not send | No package and no charged night = one-day case, outside the limit | Claims head, in the files |
| 6 | [CHANGE-6, rooms that wait](CHANGE-6-rooms-that-wait.md) **new file** | The live app puts IMCU in ICU, and unknown rooms in INP | IMCU, Nursery, Isolation and ICU ISOLATION are in no limit | Claims head, answered 30 Dec |

**Medication in INP and ICU:** confirmed, and already in version 7. Unit Price above 500 = the full amount is out. 500.00 counts, 500.01 does not. Not the daily total.

## Where does a line go, after all six?

First: a line whose Room Class waits (CHANGE-6) counts nowhere. A package line is always in Packages. For all other lines:

| The visit has a package? | Which day? | Other lines |
|---|---|---|
| Yes | A day of the package | Packages, no limit |
| Yes | A separate charged day | INP or ICU |
| No | The visit has a charged night | INP or ICU |
| No | The visit has no charged night | One-day case, no limit |

## What can go to users

- **CHANGE-1 and CHANGE-6 can go alone.**
- **CHANGE-5, 2, 3 and 4 go together.** A part of them alone gives a wrong Used %.
- Nothing goes to users before Hussain has checked the result.

## Check your result after each step

The same invented lines are used in files 1 to 5. CHANGE-6 has its own test. INP, limit 5,000 a night.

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
