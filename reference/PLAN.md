# Development plan

Insurance Limit Control. 27 Dec 2026. Status: **DRAFT, not approved.** This replaces the phases 0 to 7 of the same day.

For Akmal (developer) and Hussain. The numbers in the column "Changes" are the orange numbers in `prototype/index.html`. Open a number there to read what is new, why, an example and what to build. `prototype/index.html` shows the same changes with the calculation cards. The ready code is in `code/`: start with `code/README.md`.

## The order

| Phase | Result for the user | Changes | Can start when |
|---|---|---|---|
| 0. Check and answer | We know that Dotcare sends what we need | none | Now |
| 1. Three data flows | The app has its own data, 3 times a day, and it is checked | 28, 29, 30, 31, 6, 37, 40 | Phase 0 is answered |
| 2. Right numbers | The app counts the right amount against the right limit | Corrections, 1, 3, 4, 13, 25, 34, 38 | Phase 1 works |
| 3. Not in limit | Chemotherapy and other excluded items are taken out | 2, 5, 16, 17, 35 | Phase 2 works |
| 4. Targets | Each department, specialty and doctor has a target that adds up to the limit | 14, 15 | Phase 3 works |
| 5. Daily picture | Insurance sees the cause of the gap: per day, by diagnosis, by service | 7, 8, 9, 10, 11, 12, 32, 33, 41, 43, 44 | Phase 2 works |
| 6. Rules, suggestions and alerts | The app suggests the action, and alerts Insurance | 18, 19, 20, 39, 42 | Phase 4 works |
| 7. Teams and follow-up | Teams answer, reminders go out, results are checked | 21, 22, 23, 36 | Phase 6 works |
| 8. Extra rules | Patient status | 24 | Phase 7 works |

Phase 5 does not depend on phases 3 and 4, so Akmal can build it earlier. One exception: change 11, "What drives the gap", needs the targets of phase 4.

**Why this order:** every later part uses the charge lines and the counted charge. If phase 1 or 2 is wrong, every target, suggestion and message after it is wrong too. Phase 3 comes before phase 4, because chemotherapy in the history moves the targets of all others.

The test app of today goes on as it is. The old load and its tables stop when the last screen that reads them is replaced (phases 2 to 6).

## Phase 0. Check and answer

| Question | Who | Why |
|---|---|---|
| Does the Dotcare API send the 5 fields of DATA.md, part 5? "Done and billed" is the first one | Dotcare owner (name needed), Akmal | Phases 1 to 5 need them |
| Can one load send two whole months? How many lines a month? How long does a load take? | Dotcare owner, Akmal | A load replaces both months, 3 times a day |
| May the app keep patient ID with diagnosis, and how long? | Privacy owner (name needed) | No real data before this answer |
| Is the company share without tax? | Hussain checks some lines | The amount that counts |
| Counting: only cancelled charges, ICU and ward on one day, a limit that changes in the month | Insurance | A first answer is in the code |
| Why are the parts in the Drill-down about double the total? The likely cause: a day that was loaded twice. Which field decides ICU, on the card and in the details? | Akmal | The same fault may come again with Dotcare |
| Is the app fast enough when it counts patients again for any dates? | Akmal | The date filter of phase 5 |

**Done when:** each question has a written answer.

## Phase 1. Three data flows

- **Build:** the history load, the load 3 times a day, the new month. The states Waiting, Running, Complete, On hold and Failed. System settings, part "Loads" (only for an Admin). The notes "Data is late" and "Load on hold". A message to the Admin and Akmal when a load fails.
- **Tables:** Own copies of the tables that stay (DATA.md, part 1), Load run, Charge line, Specialty.
- **Code that is ready:** `fromApi` and `toLine` in `code/columns.js`, `applyLoad`, `pageIsOld` and `prepare` in `code/engine.js`.
- **Needs:** the answers of phase 0.
- **Done when:**
  - The test set in `code/` gives the number of lines, the patients and the eligible charge of `test-expected.csv` after load 1 and after load 2. The other figures of that file belong to phases 2 to 5.
  - `node code/test.js` shows that all checks are right.
  - The same load a second time changes no figure.
  - A load that is stopped in the middle changes no figure.
  - A cancelled line lowers the month, and the day it belongs to.
  - The tables of today are not changed.
  - A lab line and 10 ampoules of an inpatient give no night.
  - A late charge of December goes to December.
  - The new month moves the 3 months, and no month is deleted.
  - For one full month, the figures are checked against BI outside the app: patients equal, company share within 1%.

## Phase 2. Right numbers

- **Build:** the corrections (list A in the prototype). The amount that counts is a setting, with company share as the first value. Warning, Over limit and Above tolerance read from the limit rule. Status only from 50 patients, or 10 for a row. Nights from the room lines. The care sentence.
- **Tables:** Limit rule (Above tolerance from).
- **Day of the change:** old days stay as they were. Open actions go on.
- **Done when:**
  - A service of 1,000 with 10% patient share counts as 900.
  - 100 patients, 120,000 net, 15% patient share: 88.7% used by company share. With the setting on net amount: 104.3%.
  - 5,000 patients, 6,000,000: average 1,200, above the limit 250,000.
  - OPD plus ER is the total, and Patients shows the same number as Limit status.
  - For INP and ICU, the charge of all specialty rows is equal to the card. The rows show no nights, average or status (RULE-70).
  - A stay of 2 nights in ICU and 3 in the ward gives 2 and 3.
  - A charge that is not billed yet does not count, and shows apart.
  - A patient with Bupa and Bupa Aramco counts once.
  - 99.996% shows as 100.00% and is still Warning.
  - No alert to a team that may not see amounts holds an amount.

## Phase 3. Not in limit

- **Build:** Settings > Exclusions for service and medication codes: add, import, correct, approve by a second Admin, end date. The medication price rule. The recalculation of the current month and of the 3 months of history when a chemotherapy code is approved. The note "Chemotherapy not yet excluded". Packages and one-day cases shown apart.
- **Tables:** Exclusion code. The medication price is a System setting.
- **Needs:** chemotherapy codes from Pharmacy and Insurance. Without them the phase can go live with the note.
- **Done when:**
  - 100 patients, 125,000 eligible, 15,000 excluded: average 1,100.00, used 95.7%, room left 5,000.
  - One more patient with chemotherapy only: 101 patients, average 1,089.11, room left 6,150.
  - INP medication at 500.00 is counted, at 500.01 it is not.
  - The person who added a code cannot approve it.

## Phase 4. Targets

- **Build:** the five steps of RULE-49, with `targets` in `code/engine.js`. The usual charge of an invited patient and the campaign advice. The screen Targets. The columns Target today, Plus or minus and Against its own normal in the Drill-down. From phase 6, alerts for a specialty or doctor use the target.
- **Tables:** None. The targets are calculated.
- **Trend:** the average of each month beside the normal average, with `trend`.
- **Needs:** 3 full months of history, without excluded items.
- **Done when:**
  - All cases of MEASURES.md, part 3, match.
  - Departments add up to the limit total, specialties to their department, doctors to their specialty.
  - A new doctor uses the normal average of the specialty.
  - A target never changes the Bupa result and never stops a visit.

## Phase 5. Daily picture, diagnosis and filters

- **Build:** smallest loss still possible, highest average per new patient, Met or missed, last month's pace for the first 7 days, What drives the gap, Charge by type. Below a doctor: by diagnosis and then services, or by service. Filters for dates and visit type.
- **Tables:** None. The figures are calculated.
- **Done when:**
  - 400 patients, 480,000, 35 new a day, 21 days left: expected 1,135, allowed a day 39,297.62, per new patient 1,122.79.
  - 1,000 patients, 1,400,000, 40 new a day, 5 days left: smallest loss 20,000.
  - A part of a day changes the status, but not the forecast.
  - One doctor by diagnosis and by service gives the same total.
  - With a filter on, no row shows a status or a target.

## Phase 6. Rules, suggestions and alerts

- **Build:** Settings > Scenario rules, with the simple form of the prototype.
  - **WHEN:** up to three lines, and all ticked lines must be true: the status of the account ("or worse", now or expected), a specialty or doctor above its target, few patients against the same day last month.
  - **THEN:** one or more lines. Each is a task for a team, with or without approval, or an alert.
  - **CHECK:** beside the form, with the figures of now, before saving.
  - **The run:** after each complete load and after a change by an Admin. Alerts first, then tasks, then one message to the Insurance Teams chat.
  - **Approval:** Insurance ticks one or many tasks and approves them with one confirmation. Approving sends them.
  - **To the teams:** one email and one Teams message for each team, with its new tasks. The address of each team is needed. The own view of a team comes in phase 7.
- **Code that is ready:** `code/rules.js`, and the first rows of all setting tables in `code/first-rows.js`. The rules SR-01 to SR-14 are examples, not approved rules.
- **Needs a background run:** 3 times a day, with the same `engine.js` and `rules.js`. A page works only when somebody opens it. PROPOSED: a Power Automate flow starts when a load is complete and calls one Azure Function with these two files (RULES.md). Akmal confirms.
- **Tables:** Scenario rule, Rule action, Action type, Team, Action (new states and fields), Action specialty, Alert.
- **Safe start (recommended):** set every task line to "With approval" for the first weeks. Change it when Insurance trusts the suggestions.
- **Done when:**
  - A rule that is off makes nothing.
  - CHECK in the form and the next run give the same tasks and alerts.
  - One rule with two task lines sends one to its team and keeps the other until Insurance approves it.
  - The same action does not come twice for the same specialty, doctor or account, also with 3 loads a day, two rules or two lines. Two opposite actions wait until Insurance chooses.
  - Doctor, HR and follow-up tasks can never be set to "Without approval".
  - One campaign action with 3 specialties is one task with a list of 3.
  - A run sends one message, never one for each task. Nothing new: no message.
  - Late data, a load on hold or no limit rule: no new suggestion and no alert, and the screen says why.
  - "Select all" leaves out tasks about a doctor, HR and follow-ups, and tasks with an opposite action.
  - The same alert comes once a month for each limit group, and again only when the status is worse. The message to the Insurance Teams chat shows amounts and doctor names, but no patient ID. A message to another team has no amounts.

## Phase 7. Teams and follow-up

- **Build:** one role and one view for each team. Answers. Reminder, escalation, result check. "Send again" for a failed message. The patient list for CRM and the Contact Center.
- **Needs:** a yes to the patient list in the app.
- **Done when:**
  - A team sees and answers only its own tasks, without amounts. Only CRM and the Contact Center can open a patient list, with IDs only.
  - Reminder 1 day before the due date, manager 2 days after it, result 7 days after Done.
  - The nine parts of ACTION-FLOW.md work from start to end with a test action.

## Phase 8. Extra rules

- **Build:** the read-only patient status. Perhaps later, as fixed rules in the code (Hussain, 28 Dec): medication share, one large service, a doctor three months in a row with HR, "at risk and nobody acts". After that: Excel export, a screen that explains each formula, targets for INP and ICU, other insurers, Arabic.
- **Needs:** the patient review amount (Insurance). For HR: a yes from Clinical Governance.
- **Done when:** the status shows after the amount is set, and nobody can change it in the app.

## How each phase goes live

1. Akmal builds it in the test environment, with test data.
2. Hussain compares it with the prototype, number by number.
3. The Insurance team works with it and says yes.
4. Only then it goes to the live app. The next phase starts after that.

## Dates

There are no dates here yet. Akmal gives his estimate for each phase after phase 0.
