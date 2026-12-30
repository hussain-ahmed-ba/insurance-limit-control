# Change 5: A room line with amount 0 is not a night

Insurance Limit Control. 30 Dec 2026. **PROPOSED. Not in version 7 on GitHub.** Only INP and ICU. Part of five changes: read and build them in this order: 1, 5, 2, 3, 4.

**When:** start only after Hussain says "go". Change 1 can go to users alone. Changes 5, 2, 3 and 4 go to users **together**, and only after Hussain writes that the claims head confirmed them. If the claims head says no to a rule, you get a new version of the file.

## In one minute

- **Wrong now:** version 7 counts every room line as a night, also when its amount is 0. Each night adds one limit (INP 5,000) to the limit total. So a night that nobody charges makes the room left look bigger than it is.
- **Must happen:** only a room line with an amount above 0 is a night.
- **Tiny example:** 4 January Accommodation 0, 5 January Accommodation 600. Version 7: 2 nights, limit total 10,000. New: 1 night, limit total 5,000.

> **This replaces a line that we sent you before.** Our earlier sheet in the chat said: "An Accommodation row with amount 0 is still a night". That is no longer right. Please use this file.

## The rule

1. A **room line** is an inpatient line with Service Name "Accommodation" (CHANGE-1-room-night.md).
2. A **charged room line** is a room line with **Company Share above 0**. Only this line can make a night.
3. One patient + one date with at least one charged room line = **one night**, never two.
4. ICU and ward on one date: the **last charged** room line by time decides the unit. A later room line with 0 decides nothing. The line with 0 stays in the list, but gives no night.

**Setting:** the rule reads the amount of the existing setting "Amount that counts" (`amount_that_counts`, today Company Share). Never read the price. The 0 is part of the rule. It is not a setting. This change needs no new setting.

## Columns

| Column in Dataverse | Our name | Used for |
|---|---|---|
| `ilc_companyshare` (Company Share) | company_share | Above 0 = charged. **The only new use in this change** |
| `ilc_servicedate` | service_at | The date of the night. The time finds the last charged room line |
| `ilc_patientcode` | patient_id | One patient, one date, one night |
| `ilc_visitclassification` | visit_class | Only inpatient lines |
| Service Name | service_name | Finds the room line (CHANGE-1) |
| Room Class | room_class | INP or ICU |
| Quantity | quantity | Quantity 3 = 3 dates |

Check the logical names of Service Name, Room Class and Quantity. The others were checked. Unit Price is not read here.

## Steps

These steps only count nights. No line is deleted, and the charge is calculated as today.

1. Take the room lines of CHANGE-1. Leave out cancelled lines.
2. Quantity above 1: split the line into dates. Quantity 3 = 3 lines, each with a third of the amount. Version 7 does this already.
3. Leave out lines with a minus (a credit), as today.
4. **New: leave out lines with an amount of 0 or empty.**
5. For each patient and date, keep the last line that is left, by time. It is 1 night, in the unit of its Room Class.

```text
Nights of a unit = number of different (patient + date)
                   where the last room line with Company Share > 0 is in that unit
Limit total      = nights × limit a night
Used %           = counted charge ÷ limit total × 100
```

Fewer nights make a **smaller** limit total and a **higher** Used %. The counted charge does not change in this step.

**Build this change after 1, but do not show it to users before 2 and 3 are in too.** Most room lines with 0 are in package visits. Alone, this change removes their nights and leaves the package amount in INP. The example shows a loss that is not real.

## Example

The shared example, INP, limit 5,000 a night. **Before = version 7 + CHANGE-1. After = the same + this change.** Both were run.

INP nights: V1 (600, 600) stays 2. V2 (0, 0, 600) goes from 3 to 1. V3 (0) goes from 1 to 0. V4 has no room line. ICU (V5) does not change: 2 nights, 10,000, 80.6%.

| INP | Before | After |
|---|---|---|
| Nights | 6 | 3 |
| Counted charge | 24,950 | 24,950 |
| Average a night | 4,158.33 | 8,316.67 |
| Limit total | 30,000 | 15,000 |
| Used % | 83.2% | 166.3% |
| Room left | 5,050 | -9,950, so a loss of 9,950 |

The 166.3% is only a step on the way. After all five changes INP has 3 nights, 5,650 and **37.7%**: changes 2, 3 and 4 take the packages and the one-day case out of INP. See CHANGE-4-one-day-cases.md.

## What to change in the code

| File | Function | Change |
|---|---|---|
| `engine.js` | `prepare` | One more condition: the amount is above 0 |
| `test.js` | Part 6, "The columns of Dotcare" | Add the three checks below |

`columns.js` and `first-rows.js`: nothing for this change.

```js
// before: version 7 with CHANGE-1. CHANGE-1 adds isRoom. Without it this line stops with an error
if (isRoom(l) && !l.credit && (l.group === 'INP' || l.group === 'ICU')) {

// after
if (isRoom(l) && l.amount > 0 && !l.credit && (l.group === 'INP' || l.group === 'ICU')) {
```

`l.amount` is the amount of the setting, after the split by quantity. The next lines of `prepare`, which keep the last room line of the date, stay as they are. They now see only charged room lines.

```js
// test.js, part 6, directly after the line "const nights = ...". Give S to toLine, not ROOM: see CHANGE-1
const room = o => inp({ ServiceEnName: 'Accommodation', ...o }), units = (...l) => E.prepare(l, { settings: S }).lines.filter(x => x.night).map(x => x.department);
is('Change 5: a room line is a night only with an amount', [-0.01, 0, 0.01].map(CompanyShare => nights(room({ ID: 1, CompanyShare }))), [0, 0, 1]);
is('Change 5: quantity 3 with amount 0 is no night', nights(room({ ID: 1, Quantity: 3, CompanyShare: 0 })), 0);
is('Change 5: the last charged room line decides the unit', units(room({ ID: 1, CompanyShare: 600, ServiceDate: '2027-01-05T08:00:00' }), room({ ID: 2, CompanyShare: 0, RoomClassEnName: 'ICU', ServiceDate: '2027-01-05T20:00:00' })), ['INP']);
```

**Must change later, by us:** card "Nights" in MEASURES.md and COLUMNS.md (add "Company Share above 0"), GUIDE.md ("One room line for one date is one night", and part 14, "ICU and ward on the same date"), CALCULATION-FLOW.md part C, RULE-55 in BUSINESS-RULES.md, and the copy of the code and the card inside prototype v3. **Table, setting, screen layout:** no change. Limit status shows the new nights, average, limit total and Used % by itself. The figures in `test-expected.csv` stay the same: the small test set has no room line with 0.

## Special cases

| Case | Result | Why |
|---|---|---|
| Company Share 0, price 600 (the patient pays the whole room) | Not a night | Company Share decides. **Still open**, question 1 |
| Company Share 600, price 0 or empty | 1 night | The price is not read |
| Company Share empty | Not a night | `toLine` reads empty as 0. **Still open**, question 2 |
| A minus in the amount or the quantity | Not a night. The amount still counts, with its sign | A credit, the same as version 7 |
| 600 and then -600 on one date | 1 night, charge 0 | The same as version 7. How a refund looks is an older question to IT |
| One date: one room line 0, one room line 600 | 1 night | One charged room line is enough. The order makes no difference |
| Ward 600 at 08:00, ICU 0 at 20:00 | 1 INP night. Version 7: 1 ICU night | The last **charged** room line decides |
| ICU 2,000 at 08:00, ward 600 at 20:00 | 1 INP night. The 2,000 stays in ICU | Both are charged, so the last one decides, as today |
| The room code is in the exclusion list, amount 600 | 1 night. The 600 is not in the limit | An exclusion removes the charge, not the night. The same as version 7 |
| Normal stay, no package, all rooms 0, Laboratory 500 | No night. After this change alone, the 500 stays in INP without a night | After CHANGE-4 the whole visit is a one-day case, without a limit |

## How to test

Use invented lines. INP, limit 5,000. One room line for each patient, unless the row says something else.

| Given | Expected |
|---|---|
| Company Share -0.01, 0, 0.01 | 0, 0 and 1 night |
| Quantity 3 with 0. Quantity 3 with 1,800 | 0 nights. 3 nights |
| One date: ward 600 at 08:00, ICU 0 at 20:00 | 1 INP night, 0 ICU nights |
| One date: ICU 2,000 at 08:00, ward 0 at 20:00 | 1 ICU night, 0 INP nights |
| 49 room lines of 4,500 and 1 of 0 | 49 nights, "Not enough data" (the limit rule needs 50). Before this change: 50 nights, 88.2%, Within limit |
| 50 room lines of 4,500 and 1 of 0 | 50 nights, 90.0%, Warning. Before this change: 51 nights, 88.2%, Within limit |
| Shared example with changes 1 and 5 | INP 3 nights, 24,950, 166.3%. ICU 2 nights, 80.6%. Both have the status "Not enough data": fewer than 50 nights |
| Shared example with all five changes | INP 3 nights, 5,650, 37.7%. ICU the same |

## Still open

| Question | Who answers | Until then |
|---|---|---|
| 1. Is a room night with amount 0 really not a night in the contract? Also when the patient pays the whole room? | Claims head. The rule comes from his own system. He must confirm it for the contract | Not a night. Build it, but do not release it before the answer. If a visit has no charged night at all, the whole visit leaves the limit: CHANGE-3 with a package, CHANGE-4 without one |
| 2. Can Company Share be empty on a room line? Empty means "not known", which is not the same as 0 | You: count the empty ones in `ilc_servicelines`. IT, if there are any | Read as 0, so not a night |
