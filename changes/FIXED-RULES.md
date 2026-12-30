# The six fixed rules
Insurance Limit Control. 30 Dec 2026. **DRAFT.** For Akmal. Code: [`fixed-rules.js`](https://github.com/hussain-ahmed-ba/insurance-limit-control/blob/version-8-draft/code/fixed-rules.js), in the branch version-8-draft.

**In short:** you build the logic of a rule once. A user changes only its numbers, the team, the approval and On or Off.

![The screen, with invented limits](../pictures/7-fixed-rules.png)

## The rules and the numbers

| Rule | IF | THEN | Number | First | Lowest to highest | Send to | At first |
|---|---|---|---|---|---|---|---|
| **FR-1** Same specialty twice | OPD: one patient has **{1}** or more visits to the same specialty this month | Check if the second booking was needed | Visits | 2 | 2 to 20 | Contact Center | On |
| **FR-2** Above own history | OPD and ER: the average of a specialty is more than **{1}%** above its last full months, with at least **{2}** patients | Review the cases of the month | Percent; patients | 10; 5 | 0 to 200; 1 to 1,000 | Department Manager | On |
| **FR-3** New patients needed | OPD and ER: used % is over **{1}%** | Bring new patients. The app calculates how many | Percent | 100 | 100 to 200 | CRM | On |
| **FR-4** Many specialties | OPD: one patient visits **{1}** or more different specialties this month | Coordinate the care of the patient | Specialties | 3 | 2 to 20 | Family Medicine | **Off** |
| **FR-5** Cost above the night limit | INP, ICU: the visit has at least **{1}** nights, and its cost per night is above the limit | Review the cost of the visit | Nights | 2 | 1 to 30 | Admitted doctor | **Off** |
| **FR-6** Long stay | FR-5 is true, the visit has **{1}** or more nights, and there is no discharge date | Plan the discharge. Replaces the task of FR-5 | Nights | 7 | 2 to 90 | Coordinators | **Off** |

**PROPOSED, not confirmed yet:** the first numbers of FR-4, FR-5 and FR-6, and every "lowest to highest".

## What a user may change

| Part | Change? |
|---|---|
| The numbers | Yes, whole numbers between lowest and highest |
| Send to, On or Off | Yes |
| Insurance approves first | Yes. **Not for FR-1 and FR-5, and not for a doctor or HR:** always approved first |
| The text and the logic | No. A new kind of rule needs a developer |
| The limits, and the number of full months | Not here. They come from Limit rule and System setting |

PROPOSED: only the Insurance admin changes them. Write each change in the Activity log.

One new table, **Fixed rule**, with six rows: `rule_id`, `on`, `send_to`, `approval`, `number_1`, `number_2`. The first rows come from `first()`. Run `check(row)` on the screen and again on the server.

## Exact meaning

- **This month until today**, after each daily load. A rule reads the prepared lines, so excluded services, package days and rooms that wait do not count.
- **A visit** = a different Visit ID. A visit with only excluded services does not count in FR-1 and FR-4: chemotherapy comes back often.
- **More than, over, above:** the exact number is not enough. Normal 1,000 and 10%: 1,100 makes no task, 1,101 does.
- **At least, or more:** the exact number is enough. 7 nights is a long stay.
- **FR-2, FR-3:** the normal average = charge ÷ patients of the last 3 full months. Fewer than 10 patients in these months: no answer, so no task and no number.
- **FR-3:** patients needed = amount over the limit ÷ (limit − normal average of a specialty), rounded up. Only specialties that are open to campaigns, and only when their average is below the limit. The numbers are choices: do not add them up. Fewer patients than the minimum of the limit rule: no task.
- **FR-5, FR-6:** the whole stay, also its nights of last month, if the visit has a line this month. INP and ICU are calculated apart. Both above the limit: still one task. A night inside a package is not a night here.
- **One task a month** for each patient and specialty (FR-1), specialty (FR-2), patient (FR-4) or visit (FR-5, FR-6). Give the saved keys to `run` in `saved`. If a stay becomes long after its FR-5 task was sent, FR-6 makes one new task.

## Examples, all run with invented lines

| Given | Result |
|---|---|
| Cardiology on 3 and 12 January | FR-1. If the user changes 2 to 3: no task |
| Cardiology on 3 January, ENT on 12 January | No task |
| 5 patients, average 1,101, normal 1,000 | FR-2 |
| Amount over the limit 130,000, limit 1,150, normal average 500 | FR-3: 200 patients |
| Used % exactly 100% | No task |
| Three specialties in one month | FR-4, when it is on |
| INP limit 5,000: 3 nights at 5,000.00, and at 5,000.01 | No task, then FR-5 |
| 7 nights at 6,000, not discharged | FR-6, and no FR-5 |
| 7 nights at 6,000, discharged | FR-5 |
| 10 nights at 4,000 | No task: long, but not above the limit |

## How to call it

```js
const rows = savedRows;                                   // table Fixed rule. The first time: LimitFixedRules.first()
const tasks = LimitFixedRules.run({ lines: now.lines, today: '2027-01-20', rows, limits: { OPD, INP, ICU }, settings: S, campaigns_open, saved });
// each task: key, rule_id, item, text, send_to, state ('Suggested' = waits for Insurance), and its figures
```

## Privacy and care

- FR-1 and FR-4 give a Patient Code, FR-5 and FR-6 a Visit ID. **Never a patient name.** Only the team of the task may see it. Do not write the code in a Teams message: write a link to the task.
- A task starts a review. It never blocks, delays or reduces care.

## Before you turn a rule on

| Rule | Waits for |
|---|---|
| FR-1, FR-2, FR-3 | Hussain checks the result in the test environment |
| FR-4 | The claims head: Family Medicine first, or fewer Family Medicine visits? |
| FR-5, FR-6 | Changes 1 to 6 are in, and the room lines come every day |

The rule form of version 7 (`rules.js`) stays in the code. **For the first go-live, build these six first.** Team names must be the same as in the table Team: Contact Center and CRM are there. Department Manager, Family Medicine, Admitted doctor and Coordinators are new.
