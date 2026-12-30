# Change 4: How to find a one-day case

Insurance Limit Control. 30 Dec 2026. **PROPOSED. Not in version 7 on GitHub.** Only INP and ICU. Part of five changes: read and build them in this order: 1, 5, 2, 3, 4.

**When:** start only after Hussain says "go". Change 1 can go to users alone. Changes 5, 2, 3 and 4 go to users **together**, and only after Hussain writes that the claims head confirmed them. If the claims head says no to a rule, you get a new version of the file.

## In one minute

- **Wrong now:** version 7 waits for the visit type "One-day case". No column of Dotcare gives this text, so the card always shows 0 cases. The charge of these patients is in INP or ICU, but they have no night. So the average a night is too high.
- **Must happen:** the app finds a one-day case from the lines of the visit. No new column is needed.
- **Tiny example:** a patient comes for a procedure of 2,800 and medication of 200, and goes home. No package, no room night. Result: 1 one-day case, 3,000, not in the night limit.

**Never release this change without Changes 1, 5, 2 and 3.** Many package visits have no charged night. Without 2 and 3 the app does not know that they are packages, and shows them as one-day cases. The numbers are under "Example".

## The rule

An inpatient visit is a **one-day case** when both are true for the **whole visit**:

1. It has no package line (CHANGE-2-package-lines.md).
2. It has no charged room line. A charged room line is a room line (CHANGE-1-room-night.md) with Company Share above 0 (CHANGE-5-room-line-amount-0.md).

Then **all** inpatient lines of the visit go to one-day cases: cases and amount, no limit, no nights. OPD and ER lines do not change. "Whole visit" = all lines with the same Visit ID, in all months that the page reads (this month and the 3 full months before it), cancelled lines left out.

**Setting:** this change adds none. It uses the two settings of Changes 1 and 2, `room_service` and `package_category`. "Above 0" is not a setting: it is the meaning of "charged".

## Columns

| Column in Dataverse | Our name | Used for |
|---|---|---|
| Visit ID (check the logical name) | `visit_id` | Puts the lines of one visit together. Counts the cases |
| `ilc_visitclassification` | `visit_class` | Only inpatient lines |
| Service Name (check the logical name) | `service_name` | Is it a room line? See Change 1 |
| Product Classification (check the logical name), `ilc_productcode` | `category`, `service_code` | Is it a package line? See Change 2 |
| `ilc_companyshare` | `company_share` | Is the room line charged? Amount of the case |
| `ilc_servicedate` | `service_at` | The month in which the case shows |

## Steps

1. Use the same lines as CHANGE-3, step 1: this month and the 3 full months before it, all in one call of `prepare`. Do not filter by month, doctor or specialty yet.
2. For each Visit ID, answer two questions: is there a package line? Is there a charged room line? Change 3 already builds this (`visitsOf`).
3. For each inpatient line, take the first answer that fits:
   - Package line, or a package visit without a charged room line → **Packages** (Change 3)
   - The visit has a charged room line → **INP or ICU**, by the Room Class of the line
   - Otherwise → **One-day case**
4. Now filter by month and make the card: cases = number of different Visit IDs, amount = sum of Company Share.

Save no mark "one-day case" in a table. Calculate it again after each load, because the next load can bring the room line.

## Example

Shared example, limit INP 5,000. **Before** = version 7 with Changes 1, 5, 2 and 3 already in. **After** = the same plus Change 4. Only visit V4 moves (8 Jan: procedure 2,800, medication 200).

| | Before | After |
|---|---|---|
| INP nights | 3 | 3 |
| INP counted charge | 8,650 | 5,650 |
| INP average a night | 2,883.33 | 1,883.33 |
| INP used % | 57.7% | 37.7% |
| One-day cases | 0 cases, 0 | 1 case, 3,000 |
| Packages | 2 cases, 16,300 | the same |
| ICU | 2 nights, 10,000 | the same |

**What goes wrong without the package rules** (same lines). For this test we kept the function `visitsOf` of Change 3, but not its package rule. Without `visitsOf` the code stops with an error:

| Released | One-day cases | Packages | INP used % |
|---|---|---|---|
| 1, 5 and 4, without 2 and 3 | 2 cases, 10,300. Wrong: package visit V3 (7,300) is in it | 0 cases, 0 | 97.7% |
| 1, 5, 2 and 4, without 3 | 2 cases, 3,300. Wrong: V3 shows in both cards | 2 cases, 16,000 | 37.7% |
| All five | 1 case, 3,000 | 2 cases, 16,300 | 37.7% |

This is the last of the five changes, so "After" is also the result after all five.

## What to change in the code

| File | Function | Change |
|---|---|---|
| `engine.js` | `groupOf` | Two lines become one. The visit decides, not the visit type |
| `engine.js` | `visitsOf`, `prepare`, `outsideRate` | Nothing. Change 3 already gives `visit.paid_night` (= the visit has a charged room line) to `groupOf`. Without Change 3 the new line stops with the error "visit is not defined". `outsideRate` already counts the cases and the amount |
| `columns.js` | `OPEN.visit_type` | Only a text. New: "Which column says examination or follow-up?" |
| `test.js` | 5 new checks, just before "the report" at the end | See below |

```js
// before: the end of groupOf, in version 7 and also after Change 3
if (line.visit_type === 'One-day case') return 'DAY';
return line.department;

// after
return visit.paid_night ? line.department : 'DAY';
```

```js
// new checks in test.js. The first two are wrong before this change, all five are right after it
{
  const line = (service_date, company_share, more) => ({ patient_id: 'P1', visit_id: 'V1', service_date, department: 'INP', specialty: 'Surgery', service_code: 'DEMO-L01', category: 'Lab', quantity: 1, unit_price: 1, company_share, ...more });
  const room = (date, amount) => line(date, amount, { room: true }), groups = (...lines) => E.prepare(lines, { settings: S }).lines.map(l => l.group);
  is('One-day case: no package and no room line', groups(line('2027-01-08', 200)), ['DAY']);
  is('One-day case: a room line with amount 0', groups(line('2027-01-08', 200), room('2027-01-08', 0)), ['DAY', 'DAY']);
  is('One charged night: the visit is a stay', groups(line('2027-01-08', 200), room('2027-01-08', 0.01)), ['INP', 'INP']);
  is('The charged night is in the month before', groups(room('2026-12-31', 600), line('2027-01-01', 200)), ['INP', 'INP']);
  is('A package visit is never a one-day case', groups(line('2027-01-08', 200), line('2027-01-08', 7000, { package_code: 'DEMO-P01' })), ['PKG', 'PKG']);
}
```

**Later, when the change is approved:** no new table and no new setting. Screen: Limit status, INP, table "Outside the daily rate". It stays as it is, only the figures change. A case in an ICU room shows there too. Documents: the card "Packages and one-day cases" in MEASURES.md and COLUMNS.md, question 4 about the visit type in DATA.md (part 5) and COLUMNS.md, and part C of CALCULATION-FLOW.md. Prototype v3: copy the new code in, and take "visit type" out of note 35. All lines of one stay need the same Visit ID there, and all months must go into `prepare` in one call (CHANGE-3-package-visits.md).

## Special cases

| Case | Result | Why |
|---|---|---|
| Admitted today, the room line has not come yet | One-day case **until the next load that has the charged room line**. Then the whole visit moves to INP or ICU by itself. The user can see the one-day cases go down and the INP charge go up during the day | The app knows only the lines it has. Nothing must be repaired by hand |
| Admitted on 31 Dec, the first charged room line is of 1 Jan | First a one-day case of December. After the next load, the December charge is in INP of December, with 0 nights there | The visit decides, the service date gives the month |
| Room lines, all with amount 0, and no package | One-day case. **Honest: this patient slept here, so the name is not right.** Few visits. See "Still open" | No charged room line |
| Stay over the month end, the charged night only in December | The January lines stay in INP, with 0 nights in January | The whole visit is read. With only the January lines, the visit would wrongly be a one-day case |
| One-day case with lines in two months | 1 case in each month, each with its own amount | Do not add the cases of two months together |
| Visit with only a credit (minus) | 0 cases, and the amount goes down | A credit is no visit. No real line had a minus so far |
| Charged night, taken back by a minus line | Stays in INP, and still has 1 night | There was a charged room line. A **cancelled** room line is not read: then it is a one-day case |
| Package line that Change 2 cannot find: classification empty, code not in the list | No charged room line: one-day case with the package amount in it. With a charged room line: the package amount counts in INP or ICU | An Admin adds the code to the package code list. The next calculation is right |
| Only medication or only laboratory lines, INP or ICU room | One-day case, with the full amount | Exclusion codes and the medication price are only for INP and ICU |
| Unknown Room Class, specialty or contractor | The line waits, as today | A room line that waits is still read for the two questions |
| The setting `room_service` is empty or wrong | No night is found. **Every** inpatient visit without a package becomes a one-day case | Create the setting rows before the new code goes out. If INP and ICU have 0 nights, check this setting first |

## How to test

All lines are invented. Inpatient, SHARED ROOM (INP), one Visit ID, 8 January, no package, if nothing else is written.

| Given | Expected |
|---|---|
| Laboratory 900, no room line | 1 one-day case, 900. INP 0 |
| Laboratory 900, room lines with 0.00 on 3 dates | 1 one-day case, 900. INP 0 nights |
| Laboratory 900, one room line with 0.01 | INP 1 night, 900.01. No one-day case |
| Load 1: laboratory 400, medication 100. Load 2: the same, plus Accommodation 600 | Load 1: 1 one-day case, 500. Load 2: 0 cases, INP 1 night, 1,100 |
| 31 Dec: Accommodation 600, laboratory 500. 1 Jan: laboratory 250 | Dec: INP 1 night, 1,100. Jan: INP 0 nights, 250. No one-day case |
| 31 Dec: laboratory 500. 1 Jan: laboratory 250 | Dec: 1 case, 500. Jan: 1 case, 250 |
| Only a credit of -300 | 0 cases, -300 |
| Package 7,000 (classification empty, code not in the list), room line 0, laboratory 300 | 1 one-day case, 7,300. After the code is added: 1 package, 7,300, and 0 one-day cases |
| The same with the code not in the list, plus Accommodation 600 on 9 January | INP 1 night, 7,900. No one-day case, no package |
| Only medication, unit price 501, Company Share 900 | 1 one-day case, 900. Nothing in "Not in limit" of INP |
| The shared example | The numbers under "Example". All groups together: 34,950 before and after |

## Still open

| Question | Who answers | Until then |
|---|---|---|
| Day cases are outside the night limit (RULE-10). Is "no package and no charged night" the right way to find them? This is the rule of the claims head's own system. He must confirm it for the contract | Claims head | The rule above. Do not release before he says yes |
| A visit with room lines of amount 0 and no package: the patient slept. One-day case, or something else? | Claims head | One-day case. Few visits |
| When does Dotcare write the room line: at admission, or after midnight? It decides how long a new patient shows as a one-day case | IT | It corrects itself with a later load |
