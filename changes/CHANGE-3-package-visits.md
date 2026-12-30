# Change 3: What happens to a visit with a package
Insurance Limit Control. 30 Dec 2026. **PROPOSED. Not in version 7 on GitHub.** Only INP and ICU. Part of six changes: read and build them in this order: 1, 5, 2, 3, 4, 6.

**When:** build it in the test environment when Hussain sends you this file. Users get it only after Hussain has checked the result. Change 1 can go to users alone. Changes 5, 2, 3 and 4 go to users **together**.

## In one minute
- **Wrong now:** the code looks at one line at a time. Change 2 puts the package line in Packages, but the other lines of the same visit stay in the night limit, also when no night is charged. They add charge and no night, so the average a night is too high.
- **What must happen:** look at the **whole visit** first. Does it have a package? Then look at the **date** of each line. A day of the package is in Packages. A separate charged day is in the night limit.
- **Tiny example:** package 7,000, room 0, laboratory 300. After change 2, the 300 still counts in INP with 0 nights. After this change all 7,300 is in Packages, and INP gets nothing.
- **Example with an extra night:** 4 January: package 9,000, room 0, laboratory 400. 6 January: room 600, laboratory 900. Packages = 9,400. INP = 1,500 and 1 night. The 400 is **not** in INP.

**The claims head answered on 30 December 2026:** the package covers all its services and days. Separate approved days after it count by the night. So this file is new: before, the other services of the package days were in the night limit. Now they are in Packages.

## The rule
For each inpatient line of a visit **with a package line**, look at the **date** of the line:

| The date of the line | Package line | Other lines |
|---|---|---|
| Has a charged room line (Company Share above 0) | Packages, no limit | INP or ICU, by Room Class of the line |
| Has a room line with amount 0, or a package line, and no charged room line | Packages, no limit | Packages, no limit |
| Has none of them, for example the day of discharge | - | The same as the last earlier date of the visit that has one. No earlier date: Packages |

- A visit without a package line: this change does nothing. See `CHANGE-4-one-day-cases.md`.
- Dotcare sends no column that says "approved extra day". **We use the charged room line as the sign.** This is our reading of the answer.
- Whole visit = all lines with the same Visit ID, in all months that the page reads (this month and the 3 full months before it), cancelled lines left out.
- Package line: see `CHANGE-2-package-lines.md`. Room line: see `CHANGE-1-room-night.md`. Charged: see `CHANGE-5-room-line-amount-0.md`.
- Exclusions (code list, medication price) come **after** this decision, and only for lines in INP or ICU.
- Settings: no new one. It uses `room_service` (change 1), `package_category` and the package code list (change 2), and the old setting `amount_that_counts` (today Company Share).

## Columns
| Column in Dataverse | Our name | Used for |
|---|---|---|
| Visit ID (**check the logical name**) | visit_id | Puts the lines of one visit together |
| Visit Classification, `ilc_visitclassification` | visit_class | Only inpatient lines. OPD and ER do not change |
| Service Name (**check the logical name**) | service_name | Room line |
| Company Share, `ilc_companyshare` | company_share | Is the room line charged? |
| Product Classification (**check the logical name**), Product Code `ilc_productcode` | category, service_code | Package line |
| Room Class (**check the logical name**) | room_class | INP or ICU for the other lines |

No new column, table or setting. The answer is not saved: the page calculates it at each opening.

## Steps
1. Read all lines of this month and of the 3 full months before it, as today. **Put all months in one call of `prepare`.** Do not filter by month, by date, or by INP and ICU before it. The filter on one account and one hospital stays as it is. **Give the lines that wait too.**
2. First pass, over all lines that are not cancelled. For each Visit ID keep:
   - `pack` = yes, when one inpatient line is a package line.
   - `paid_night` = yes, when one room line has a Company Share above 0 (a line with a minus is a credit and does not count).
   - `days` = a list of dates. A date with a charged room line = **extra day**. A date with only a room line of 0 or a package line = **package day**. When a date has both, it is an extra day.
3. Second pass, for each inpatient line:
   - IF it is a package line → Packages.
   - ELSE IF `pack` is yes: take the last date in `days` that is on or before the date of the line. IF it is an extra day → INP or ICU, by the Room Class of the line. ELSE (a package day, or no such date) → Packages.
   - ELSE → INP or ICU, by the Room Class of the line.
4. Then exclusions, nights and totals, as today. Filter by month or date only now.

A line that waits (unknown Room Class, specialty or contractor) does not count, but step 2 still reads it. `prepare` finds these lines and keeps them out of the totals. README.md of the code, part 4, says today that you must not give them to the calculation. **With this change that is wrong:** if the charged room line is left out, the extra day goes to Packages.

## Example
Run on 30 Dec 2026 with the shared example. "Before" = version 7 with changes 1, 5 and 2. "After" = the same, plus only this change.

| | Before | After this change |
|---|---|---|
| INP nights | 3 | 3 |
| INP counted charge | 8,950 | 8,650 |
| INP average a night, used % (limit 5,000) | 2,983.33, 59.7% | 2,883.33, 57.7% |
| ICU nights, counted, used % | 2, 10,000, 80.6% | the same |
| Packages | 2 cases, 16,000 | 2 cases, 16,300 |
| All lines together | 34,950 | 34,950 |

- **V3 changes:** no charged night, so the laboratory of 300 moves from INP to Packages (7,000 + 300 = 7,300).
- **V2 stays the same:** it has a charged night on 6 January. The package of 9,000 is in Packages. 600 + 150 + 750 = 1,500 and one night are in INP.

After all five changes: INP 3 nights, 5,650, average 1,883.33, used 37.7%. The last 3,000 leaves INP with `CHANGE-4-one-day-cases.md`.

## What to change in the code
| File | Function | Change |
|---|---|---|
| engine.js | `visitsOf` | New. The first pass (step 2) |
| engine.js | `extraDay` | New. Is this date outside the package? (step 3) |
| engine.js | `groupOf` | Gets the answers of the visit and the date |
| engine.js | `prepare` | Calls `visitsOf` once, on the full list, before the loop. Gives the answers to `groupOf` |

```js
// NEW, before prepare. isRoom is the new function of change 1. addDays is already in engine.js
function visitsOf(list, settings) {
  const m = new Map();
  for (const l of list) {
    if (l.line_status === 'Cancelled') continue;
    const v = m.get(l.visit_id) || { pack: false, paid_night: false, days: new Map() }, amount = l[settings.amount_that_counts];
    if (l.package_code) v.pack = true;
    if (isRoom(l) && !(l.quantity < 0) && amount > 0) {
      v.paid_night = true;
      for (let i = 0; i < Math.max(1, Math.round(l.quantity) || 1); i++) v.days.set(addDays(l.service_date, i), true);
    } else if ((l.package_code || isRoom(l) && amount === 0) && !v.days.has(l.service_date)) v.days.set(l.service_date, false);
    m.set(l.visit_id, v);
  }
  return m;
}
/* Package visit: true = a day outside the package. A date without a room line and a package line follows the last known date before it */
function extraDay(visit, date) {
  let last = '';
  for (const d of visit.days.keys()) if (d <= date && d > last) last = d;
  return !!last && visit.days.get(last);
}
// groupOf, BEFORE. "..." = the lines that stay as they are
function groupOf(line) {
  if (line.department === 'OPD' || line.department === 'ER') return 'OPD';
  if (line.package_code) return 'PKG';
  ...
// groupOf, AFTER
function groupOf(line, visit = { pack: false, paid_night: true }, date = line.service_date) {
  if (line.department === 'OPD' || line.department === 'ER') return 'OPD';
  if (line.package_code || visit.pack && !extraDay(visit, date)) return 'PKG';
  ...
// prepare: one new line before the loop "for (const line of list)", and one change inside the loop. i = the night of a room line with more nights
const visits = visitsOf(list, settings);
group: groupOf(line, visits.get(line.visit_id), addDays(line.service_date, i))      // before: groupOf(line)
```

**Must change later, together:** RULE-10 and RULE-56 in BUSINESS-RULES.md. Part C of CALCULATION-FLOW.md. README.md of the code, part 4 (the lines that wait). Cards "Packages and one-day cases" and "Eligible charge" in MEASURES.md. `test.js`: the cases below (no old check breaks because of this change). Prototype: table "Outside the daily rate"; it also calls `prepare` for the history and for January apart, and with this rule one call must hold both.

## Special cases
| Case | Result | Why |
|---|---|---|
| Package in December, charged night in January | December: all in Packages. January: the night and its services in INP | The visit is one. Read January alone and the app does not know that the visit has a package |
| The charged room line comes in a later load | Only the lines of that day, and of later days without a room line, move from Packages to INP. The package days do not change | Correct. Nothing is saved, so all figures are new after each load |
| Visit began before the 3 months of history | A package line or charged night of that time is not seen, so other lines can be in the wrong place | Very rare: for this month, the stay must be longer than 3 full months. Accept it |
| Package in ICU | Same table | One rule for both units |
| ICU inside the package (room 0), extra night in the ward | The ICU days are in Packages. Only the ward night is in INP | The package covers its days |
| Charged room line on the same date as the package line | The package line in Packages. The room and the other lines of that date in INP or ICU | The date has a charged night |
| Services before the first known date of the visit | Packages | No earlier date to follow |
| Two packages in one visit | Both amounts in Packages, 1 case | A case is a visit |
| A package visit with lines in two months | 1 case in each month where it has a line in Packages. The amount can be 0 | Cases are counted for each month |
| Charged room line, and a credit with a minus | The visit still has a charged night, and the night still counts | As in version 7. No minus was seen in real lines |
| Quantity of the charged room line is 0 or empty | A charged night, the same as in CHANGE-5 | Company Share decides. Quantity was 1 on every real room line |
| Visit ID is empty | All lines without Visit ID look like one visit: wrong | Keep Visit ID required. It was always filled in real lines |
| Line with an unknown Visit Classification | It waits, and is not read for the two answers | We do not know that it is inpatient |

## How to test
Every visit has a package line of 9,000 in the ward on 4 January, if nothing else is said. All results were run.

| Given | Expected |
|---|---|
| Laboratory 300, room line 0 | Packages 9,300. INP 0, 0 nights |
| Laboratory 300, room line 0.01 | Packages 9,000. INP 300.01, 1 night |
| Laboratory 300, room line 600 | Packages 9,000. INP 900, 1 night |
| Laboratory 300, no room line | Packages 9,300. INP 0 |
| 30 Dec: package, room 0, laboratory 400. 1 Jan: room 600, laboratory 900 | December: Packages 9,400, INP 0. January: INP 1,500, 1 night |
| Load 1: laboratory 400, room 0. Load 2 adds 6 Jan: room 600, laboratory 900 | Load 1: Packages 9,400, INP 0. Load 2: Packages 9,400, INP 1,500, 1 night. INP of 4 January stays 0 |
| The same as load 2, and nursing care 150 on 7 January, without a room line | Packages 9,400, INP 1,650, 1 night. The day of discharge follows the extra night |
| Laboratory 400 and room 0 on 4 January, nursing care 150 on 5 January, without a room line | Packages 9,550, INP 0 |
| All in ICU: laboratory 500, room 0 | Packages 9,500. ICU 0, 0 nights |
| MRI 1,200 (code excluded), medication 500 at unit price 500.00, medication 501 at unit price 500.01, room 600 | Packages 9,000. INP counted 1,100, not in limit 1,701 |
| The same, room 0 | Packages 11,201. INP 0, not in limit 0 |
| Laboratory 300, room 600 with an unknown Room Class | Packages 9,000. INP 300, 0 nights, 1 line waits. If you get Packages 9,300, the line that waits was not given to `prepare` |
| OPD visit with a package, or an ER line with the same Visit ID | No change: it counts in OPD and ER |
| Always. INP and ICU = counted + not in limit | INP + ICU + Packages + one-day cases + OPD and ER + waiting = all lines that are not cancelled |

## Still open
| Question | Who answers | Until then |
|---|---|---|
| Is a charged room line always the sign of a separate approved day? | Claims team, when they check the first real visits | Yes |
| Logical names of Visit ID, Service Name, Product Classification and Room Class | Developer, in the table | Display names |
