# Insurance Limit Control: the guide

For Akmal. 28 December 2026, version 7. **DRAFT.** All example figures are invented.

This one file explains everything that changes in the app, in business words and in technical words. Read it first. The files in `reference/` hold the full detail of each part. If this guide and a reference file differ, tell Hussain. Do not choose one yourself.

**Labels.** Nothing here is a final approval. **Decided** = Hussain said so. **Proposed** = our suggestion, it can still change. **Open** = nobody has answered.

## 1. In one minute

The insurer pays up to a limit for each patient, as an **average of the month**. Example: limit 1,150 and 100 patients. The month may cost 115,000. Everything above that is a loss.

| | The app today | The new app |
|---|---|---|
| Data | Ready figures come from SQL, once a day | The app keeps its own service lines from Dotcare, 3 times a day, and calculates every figure itself |
| What counts | The company share of everything | The company share, without the items that are not in the limit |
| Target | One limit for everybody | Each department, specialty and doctor has its own target. The app calculates it. All together always give the limit |
| Finding the problem | A person looks for it | The app shows which specialties drive the gap |
| Actions | A person writes each one by hand | Rules of an Admin make the task. It goes out at once, or Insurance approves it |
| Message to Teams | Written by hand each day | One message after each run of the rules |
| Follow-up | Nobody sees if it helped | The team answers in the app, reminders go out, and the result is checked after 7 days |

**One sentence that is always true:** clinically necessary care is never delayed or reduced for financial reasons. Doctor-level figures are review triggers, not caps. No screen and no rule can block a visit.

## 2. What was replaced on the way

The idea changed several times. If you find an older file or remember an older talk, this is what counts now.

| Before | Now | Why |
|---|---|---|
| Net amount before patient share | **Company share.** A service of 1,000 with 10% patient share counts as 900. For now there is no other choice | The insurer pays only its share |
| Figures from SQL and BI | Own service lines from the Dotcare API. BI is only a check outside the app | The app must calculate targets itself |
| Own limits for a specialty, typed by hand | **Targets that the app calculates by weight** | The mix of patients changes every day |
| Bupa and Bupa Aramco apart | One account, one limit | It is the same contract |
| AI makes the actions | **Fixed rules in the app.** AI perhaps later | The rules are clear enough |
| Long rule form with groups, AND, OR | **Simple form: WHEN, THEN, CHECK** | It was too complicated |
| Alert subscriptions for each person | An alert is one line of a rule | One place for all rules |
| Add to a list, then "Send all" | Tick one or many, then "Approve and send" | One step less |
| Table "Limits in force" under Limit rules | A tag "In force" in the table Limit rules | Both showed the same |
| Minimum days, alternatives, column "Campaigns" on Targets | Removed | Nobody asked for them |

## 3. The data: three flows

**Business.** The app gets the service lines itself.

| Flow | When | What it does |
|---|---|---|
| History | Once at the start | Loads the last 3 full months. They are only used for the weights of the targets |
| Today | 3 times a day | Loads all lines of this month and of last month, and **replaces** them |
| New month | Day 1 of a month | The 3 months move by one. No month is deleted |

Why replace, and not add? When the month is replaced, late, changed and cancelled charges are right without extra work, and nothing counts twice.

**Technical.**
- Tables: Load run, Service Line. Functions: `fromApi` and `toLine` in `columns.js`, `applyLoad` in `engine.js`.
- **From which column each figure is made: `reference/COLUMNS.md`.** Read it before you build a table.
- **No calculated figure is saved.** The page reads the raw rows and calculates each time it opens. Tables with results would need a refresh all the time.
- States of a load: Waiting, Running, Complete, On hold, Failed. People see new figures only when it is **Complete**. "Complete" is written last.
- **Failed:** the number of lines is not the number that Dotcare sent. Try again 1 time, then tell the Admin.
- **On hold:** the patients or the charge of the month fall more than 20%, or the load is empty. An Admin accepts a fall with a note, or loads again. An empty load can only be loaded again. The old figures stay until then.
- The page reads the lines, never Dotcare. A key in the page would be visible in the browser.
- Dataverse gives at most 5,000 rows in one answer. Read all parts, and compare the number with the load.
- A wrong word is dangerous: a Choice comes from Dataverse as a number. Change it to the word ("Cancelled", "OPD") before you call the calculation. Otherwise a cancelled charge counts, and there is no error.

Detail: `reference/CALCULATION-FLOW.md` parts A to C, `reference/DATA.md` parts 2 to 5.

## 4. The main figures

| Figure | Equation | Example | Function |
|---|---|---|---|
| Counted charge | Company share of all lines from Dotcare − items not in the limit | 125,000 − 15,000 = 110,000 | `prepare`, `totals` |
| Unique patients | Each patient once in the month. **Never add up** the patients of rows | 100 | `totals` |
| Average | Counted charge ÷ patients | 110,000 ÷ 100 = 1,100 | `summary` |
| Limit total | Patients × limit | 100 × 1,150 = 115,000 | `summary` |
| Used % | Counted charge ÷ limit total | 95.7% | `summary` |
| Room left, or loss | Limit total − counted charge | 5,000 left | `summary` |
| Status | From 90% Warning, from 100% Over limit, from 120% Above tolerance | Warning | `status` |

- All percentages and days come from the limit rule or from System settings. None is typed in the code.
- The **exact** figure decides. 99.996% shows as 100.00% and is still Warning.
- Fewer than 50 patients: "Not enough data". Fewer than 10 in a row: no status for this row.
- Every line that Dotcare sends is done and billed. The app does not check it.
- The doctor of a charge: OPD and ER = the doctor of the visit. INP and ICU = the admitted doctor.

**What is not in the limit.** One table, Exclusion code, with 8 columns, the same as the list of Insurance:

| Insurer | Service code | Service name | Category | Excluded in OPD | Excluded in ER | Excluded in INP | Excluded in ICU |
|---|---|---|---|---|---|---|---|
| Bupa | DEMO-R02 | MRI | MRI | No | No | Yes | Yes |
| Bupa | DEMO-H01 | Chemotherapy drug (demo) | Chemotherapy | Yes | Yes | No | No |

A line is not in the limit when its insurer and Product Code are in the table, and the column of its department says Yes. So this MRI counts in OPD, and not in INP. There are no dates and no approval: a change counts at once, for all months. The Activity log keeps who changed what. The app compares **codes, never words in a name**. A patient who came only for an excluded item still counts as a patient. For INP and ICU, medication with a unit price above 500 is not in the limit: 500.00 counts, 500.01 does not. Function: `exclusionReason`. The list of codes and categories comes from Insurance. It is not in this folder.

**INP and ICU.** The limit is for a night, not for a patient. One room line for one date is one night. A stay in both units is split by date. Specialties, doctors and services show charge and share only, because a night belongs to the whole stay. They have no target yet.

**Until month end.** The app makes two forecasts: with the pace of the last 7 full days, and with the pace since day 1. It shows both. Rules and alerts use the worse one. In the first 7 days it uses the pace of last month.

| Figure | Equation | Example |
|---|---|---|
| Expected patients | Patients now + new patients a day × days left | 400 + 35 × 21 = 1,135 |
| Allowed a day | (Limit × expected patients − counted charge) ÷ days left | (1,305,250 − 480,000) ÷ 21 = 39,297.62 |
| Highest average per new patient | The same amount ÷ new patients | 825,250 ÷ 735 = 1,122.79 |
| Smallest loss | Shown when nothing is left: counted charge − limit × expected patients | 1,400,000 − 1,380,000 = 20,000 |

Functions: `pace`, `project`, `forecast`. Every figure has a card in `reference/MEASURES.md`: equation, example, special cases, screen, table and function. In the prototype choose **Developer**, then **How?** beside a figure.

## 5. The target of a specialty or a doctor (dynamic)

**Business.** The limit is one number for everybody, but a surgeon always costs more than a family doctor. So each one gets an own target. Nobody types it. The app calculates it again after every load, from two things: how many patients came **this month**, and what a patient of this specialty **normally** costs (last 3 full months). A specialty with more weight gets a larger part of the limit. All targets together are always exactly the limit.

**The five steps, with an example.** Limit total = 150 patients × 1,150 = 172,500.

| Step | First | Second | Third | Together |
|---|---|---|---|---|
| Patients so far this month | 50 | 20 | 80 | 150 |
| 1. Normal average: charge ÷ patients, last 3 full months | 1,600 | 2,000 | 800 | |
| 2. Normal charge: patients × normal average | 80,000 | 40,000 | 64,000 | 184,000 |
| 3. Weight: own normal charge ÷ all normal charges | 43.48% | 21.74% | 34.78% | 100% |
| 4. **Target today for one patient:** weight × limit total ÷ patients | **1,500** | **1,875** | **750** | |
| 5. Plus or minus: counted charge − target × patients | 85,000 − 75,000 = **+10,000** | | | |

- **It goes in steps:** limit total → OPD and ER → specialties → doctors. Each level adds up to the level above.
- **It moves** after each load, because patients change. 10 more patients in the second one: 1,443.14, 1,803.92 and 721.57. Together that is still the limit.
- **Above target** starts a review. Nothing is blocked. "Against its own normal" shows beside it, so everybody sees if the specialty really changed.

**Technical.**
- Functions: `monthlyResult`, `history`, `targets`, `targetOf`. No table: the page calculates them.
- **Monthly trend:** the same average for each month, beside the normal average. Function `trend`. It shows in the window of a target, and in "What drives the gap" on Limit status with one icon.
- One patient in three months counts 3 times in the normal average, once in each month.
- **Never put the charge of this month into the weight.** Then every specialty would have the same used %, and nobody would stand out.
- Fewer than 10 patients in the history, or a new doctor: use the normal average of the specialty. A new specialty: use the one of the department.
- Fewer than 10 patients this month: show the target, but no status.
- A patient of two specialties counts in both rows, but once in the total.
- A charge belongs to the doctor who **ordered** it. We have not seen this column yet, so the code uses the doctor of the visit.
- The screen Targets has a bar for OPD, ER, each specialty and each doctor: target, actual, weight. Services have no target and no bar.

Detail: `reference/MEASURES.md` part 3, with more cases to test.

## 6. The scenario rules

**Business.** An Admin sets up a rule on one page, without a developer.

| Part | What the Admin does | Example |
|---|---|---|
| **WHEN** | Ticks one, two or three lines. All ticked lines must be true | Bupa is Over limit or worse, now **and** Cardiology or Orthopedics is 30% or more above target |
| **THEN** | Adds one or more lines. Each is a task or an alert, with its own team, days and sending | 1. More campaigns for Dermatology, Networking, 2 days, without approval. 2. Another date for non-urgent follow-ups, Contact Center, 1 day, with approval. 3. An alert |
| **CHECK** | Reads what the rule does with the figures of now, before saving | Orthopedics is found. 2 tasks and 1 alert |

The three WHEN lines are: the status of the account (now or expected at month end), a specialty or doctor above its target by some percent **or with an average of a direct number, for example SAR 1,300 or more**, and fewer patients than on the same day last month. "This **or** that" is two rules. INP and ICU have only the first line.

**With or without approval:** the mark on the THEN line decides. Tasks about a doctor, for HR or about follow-ups always need approval, and the Admin cannot change that.

**Technical: the tables.** One rule = one row in **Scenario rule**. One THEN line = one row in **Rule action**. A line that is not ticked is saved empty. For the example above:

| Scenario rule | account_status | status_of | look_at | names | above_target_pct | average_from | patients_below_pct | on |
|---|---|---|---|---|---|---|---|---|
| SR-01 | Over limit | Now | Specialty | Cardiology; Orthopedics | 30 | (empty) | (empty) | Yes |

For "Cardiology has an average of SAR 1,300 or more": `above_target_pct` is empty and `average_from` is 1300. Exactly one of the two is filled. The direct number is only a condition of this rule. It does not change the target.

| Rule action | kind | action_type | for_whom | specialties | team | due_days | sending |
|---|---|---|---|---|---|---|---|
| SR-01-1 | Task | Increase campaign volume | Chosen specialties | Dermatology | Networking | 2 | Without approval |
| SR-01-2 | Task | Offer another date for non-urgent follow-ups | The ones found | | Contact Center | 1 | With approval |
| SR-01-3 | Alert | | Whole account | | | | |

**Technical: one run.** It starts when a load is Complete, and when an Admin changes a rule, a limit or a code. Only one run at a time.

```text
IF the data is late, on hold or failed, or there is no limit rule,
   or there are fewer than {50} patients
  change nothing, and show the reason
ELSE
  1. check every rule that is On                       checkRule
  2. save the new alerts                               alertsToRaise
  3. make the tasks                                    runRules
     gone reason       → the waiting task becomes Expired
     still true        → its reason gets the new figures
     new, with approval → Suggested, it waits for Insurance
     new, without       → Open, it is sent to the team
  4. send one message to the Insurance Teams chat      messageRows
     only what is new. Nothing new: no message
```

- **The same task is never made twice.** Same = action, team, limit group, and the specialty, doctor or account. This is also true for two rules and for 3 loads a day.
- **Two rules, one with approval and one without:** one task, and it waits.
- **Two opposite tasks** (more and fewer campaigns for one specialty): both wait until Insurance chooses.
- **Campaigns, and tasks that bring new patients, are one task with a list** of specialties. All others are one task for each item.
- **The message to Insurance** has amounts and doctor names, but no patient ID. The message to a team has no amounts.
- `problemOf` checks the form. Call it in the page and again before you save.

**States of a task:** Suggested → Open → Acknowledged → In progress → Done. After the check, the field `result` says Improved or No improvement, and the state stays Done. Other endings: Rejected, Expired, Not feasible, Cancelled.

**The rules SR-01 to SR-14 in `code/first-rows.js` are examples.** Nobody approved them. Insurance sets the real ones.

Detail: `reference/RULES.md` (the whole solution with 37 scenarios), `reference/ACTION-FLOW.md` (every step in pseudocode).

## 7. What runs the rules when nobody opens the app

**Business.** A web page works only when somebody opens it. The figures are fine that way. Alerts, tasks and reminders are not: they must go out also when nobody looks. **Decided:** after each refresh a Power Automate flow checks the rules and sends one message to the Teams chat.

**Technical, proposed. You confirm it.** Power Automate cannot run our JavaScript. So the flow calls **one Azure Function** that holds the same `engine.js` and `rules.js`. The Function reads the lines, saves the alerts and tasks, and gives back the rows of the message. The flow sends them. In this way the calculation exists only once.

- **Only this run makes alerts, tasks and messages.** A page that a user opens only shows figures. It saves no figure and makes no task.
- Only one run at a time. The answer must come in less than 120 seconds.
- A Teams message holds about 28 KB. Show at most 30 rows, then "and n more in the app".
- One more check by the clock, 2 hours after each planned load: if no load came, tell the Admin.
- Without an Azure subscription: a Dataverse plug-in can do it, but then the calculation must be written a second time in .NET.

## 8. The screens

| Screen | What changes |
|---|---|
| Limit status | Status, cause and forecast first, the rest opens with a click. New: not in the limit, what drives the gap, allowed a day |
| Drill-down | Department → specialty → doctor → by diagnosis or by service. Target today, plus or minus. Filters for dates and visit type |
| Targets | New. A bar for each department, specialty and doctor. A click on a name shows the five steps |
| Actions | Approve one or many. A view for each team, with only its own tasks |
| Alerts | Behind the bell. They come from the rules |
| Settings > Scenario rules | New. The simple form |
| Settings > Exclusions | New. One table: the code, and Yes or No for OPD, ER, INP and ICU |
| Settings > Limit rules | New column "Above tolerance from", tag "In force" |
| Settings > System settings | New part "Loads", and all numbers of the app |
| Dashboard | An icon for now. It is developed later |

**Who sees what:** amounts only for Insurance, Admins, Management and OPD Coordinators. The other teams see only their own tasks, without amounts. Only CRM and the Contact Center open a patient list, from their own task, with IDs only. Protect this in Dataverse too, not only in the page. Table: `reference/DATA.md` part 7.

## 9. The tables

**The tables of today are never changed.** They stay, so that we can go back. The new version has its own 17 tables. Proposed names: with `_v2`, for example `limit_rule_v2`.

| | Tables |
|---|---|
| **Own copy, the same** | Account, Business unit, Map source values, Activity log |
| **Own copy, with changes** | Limit rule, Specialty, Action type, Action, Alert, System setting |
| **New** | Load run, Service Line, Exclusion code, Scenario rule, Rule action, Team, Action specialty |
| **Left behind** | Daily result (the page calculates it), Alert subscription (scenario rules replace it), and Visit, Charge, Night stay, Doctor, Diagnosis (all in one Service Line now, proposed) |

The daily load of today stops when the new version is accepted. To go back, open the app of today and start its load again.

The drawing, the columns and every formula: `reference/COLUMNS.md`. All fields: `code/tables.csv`. The comparison with the model of 17 December: `reference/DATA.md` part 9.

## 10. The code that is ready

| File | What it does |
|---|---|
| `code/engine.js` | All calculations. No screen, no connection, no fixed limit |
| `code/columns.js` | From which Dotcare column each of our columns comes |
| `code/rules.js` | The rules, the check of the form, the message, reminders, moves of a task |
| `code/checks.js` | The input checks of all forms: what a user may save. The list is in part 15 |
| `code/first-rows.js` | First values: 25 settings, limit rules, action types, teams, example rules |
| `code/tables.csv` | Every table and field |
| `code/test.js` | The test. Run `node code/test.js`. All checks must be right |
| `code/test-lines.csv`, `test-expected.csv` | A small test set, and the right figures. Load it into your test tables: your screens must show the same |

The prototype runs the same calculation and rule files. So what you see there is what the code does. How to call each function: `code/README.md`.

**You build:** the tables, the connection to Dotcare, the reading and saving, the screens in the React app, the security, email and Teams, and the background run.

## 11. The order to build

| Phase | Result | Changes (part 12) | Needs |
|---|---|---|---|
| 0. Check and answer | We know that Dotcare sends what we need | | The questions of part 13 |
| 1. Three data flows | The app has its own checked data | 28, 29, 30, 31, 6, 37, 40 | Phase 0 |
| 2. Right numbers | The right amount against the right limit | 1, 3, 4, 13, 25, 34, 38 | Phase 1 |
| 3. Not in the limit | Excluded items are taken out | 16, 2, 5, 17, 35 | Phase 2 |
| 4. Targets | Targets that add up to the limit | 15, 14 | Phase 3 |
| 5. Daily picture | Insurance sees the cause of the gap | 7 to 12, 32, 33, 41, 43, 44 | Phase 2 |
| 6. Rules and alerts | The app makes the tasks and sends the messages | 18, 19, 20, 42, 39 | Phase 4, and the background run |
| 7. Teams and follow-up | Answers, reminders, result check | 21, 22, 23, 36 | Phase 6 |
| 8. Extra rules | Patient status | 24 | Phase 7 |

**Why this order:** every later part uses the service lines and the counted charge. If phase 1 or 2 is wrong, every target, task and message after it is wrong too. Phase 5 does not wait for 3 and 4, except change 11, which needs the targets of phase 4.

Each phase has a list "Done when" in `reference/PLAN.md`. Hussain tests each phase against the prototype before the next one starts.

## 12. All changes, by number

The numbers are the orange numbers in the prototype. Click one there to read why, an example and what to build.

| No. | Change | Today | New | Code | Phase |
| --- | --- | --- | --- | --- | --- |
| 1 | Counted charge | The app adds up the company share of everything. | Still the company share, but the excluded items are taken out. | engine.js: totals, summary | 2 |
| 2 | Not in limit | Everything is counted, also chemotherapy. | Excluded items are taken out of the counted charge. They stay visible as "Not in limit". The patient still counts. | engine.js: exclusionReason, totals | 3 |
| 4 | Three levels, all read from the limit rule | OPD and ER warn from 80%. A status needs only 1 patient. | Warning from 90%, Over limit from 100%, Above tolerance from 120%. A status needs 50 patients, and 10 for a row in the Drill-down. | engine.js: status | 2 |
| 5 | Note: Chemotherapy not yet excluded | No note. | The note shows while no code is Yes for OPD or ER. After that, the app calculates all months again. | engine.js: exclusionReason | 3 |
| 6 | Note: Data is late | Old figures look like new ones. | If a load fails, also after one more try, or does not finish within 2 hours, a note shows the date of the last figures. Rules make no suggestions until a load works. | engine.js: applyLoad | 1 |
| 7 | Allowed a day, and the smallest loss | When nothing is left, the app says "None left". | It says SAR 0 and shows the smallest loss still possible. | engine.js: project | 5 |
| 8 | Highest average per new patient | Not on the screen. | It shows how much each new patient may cost on average until the month ends. The rows "Expected patients" and "Expected charge" show what it is made of. | engine.js: project | 5 |
| 9 | Last full day: Met or Missed | Not on the screen. | The charge of the last full day is compared with the amount that was allowed the day before. | engine.js: metOrMissed | 5 |
| 10 | First 7 days: last month's pace | The forecast uses very few days, so it jumps. | For the first 7 days, the forecast uses the pace of last month and says so. | engine.js: forecast | 5 |
| 11 | What drives the gap | Specialties are sorted by charge only. | The specialties with the largest amount above their own target come first, 5 at most. | engine.js: drivers | 5 |
| 12 | Charge by type | Not on the screen. | The charge is split into consultation, lab, radiology, medication and more. Striped bars are not in the limit, with their reason. | engine.js: byType | 5 |
| 13 | The care sentence | Missing on the screens seen on 27 Dec. | It shows on Limit status, Drill-down, Targets, Alerts and Actions. | – | 2 |
| 14 | Target today in the Drill-down | Every specialty and doctor is compared with 1,150. | You can start from the department: OPD or ER, then specialty, then doctor. Each one shows its target today, plus or minus, and the result against its own normal. | engine.js: targets, targetOf | 4 |
| 15 | Targets, calculated by weight | Does not exist. | Each department, specialty and doctor gets a target. The app calculates it from the patients so far and the average of the last 3 full months. All targets together are always the Bupa limit. Nobody types a target. | engine.js: split, targets | 4 |
| 16 | Settings > Exclusions | Does not exist. | One table for service and medication codes: insurer, service code, service name, category, and Yes or No for OPD, ER, INP and ICU. An Admin adds, changes or imports codes. A change counts at once, for all months. | engine.js: codeIndex, exclusionReason | 3 |
| 17 | Medication price rule, INP and ICU only | All medication is counted. | Inpatient medication with a unit price above 500 is not in the limit. | engine.js: exclusionReason | 3 |
| 18 | Settings > Scenario rules: the simple form | Does not exist. | A rule is one page: WHEN, THEN, CHECK. WHEN has three lines: the status of the account, a specialty or doctor above its target, and few patients. The Admin ticks the lines that must be true. A specialty or doctor is compared with its target by a percent, or with an average in SAR that the Admin writes. THEN has one line for each action or alert. CHECK shows what the rule does with the latest figures, before it is switched on. | rules.js: checkRule, tasksOf, runRules, problemOf | 6 |
| 19 | Actions to approve | A person must find the problem and add the action. | The rules run after every load and after a change by an Admin. The app suggests the action and says why. Insurance ticks one or many, or "Select all", then "Approve and send". One question first, then all go out at once. The old step "list, then Send all" is gone. | rules.js: runRules | 6 |
| 20 | With or without approval | A person sends every action. | Each line of THEN has the field Sending. "Without approval" goes straight to the team. "With approval" waits in Actions. | rules.js: atOnce, approvalFixed | 6 |
| 21 | Own view for each team | Teams get a message, but have no screen. | Networking, CRM, Contact Center and the other teams see only their own tasks. They answer there: Acknowledged, In progress, Done or Not feasible. | – | 7 |
| 22 | Reminder and escalation | Does not exist. | A reminder goes 1 day before the due date. 2 days after it, the manager is told. | rules.js: followUp | 7 |
| 23 | Did the action work? | Average before and after are shown, but nobody decides. | 7 days after Done, the app compares the expected month-end average before and after: Improved or No improvement. When the month has ended, it uses the final average. | engine.js: expectedAverage, resultOf | 7 |
| 24 | Doctor review status of a patient | Does not exist. | A read-only column with the status from the doctor system. It stays off until Insurance gives the amount. | – | 8 |
| 25 | INP and ICU limits for now | An older limit a night. | INP 5,000 and ICU 6,200 a night, for now. | checks.js: problemOfLimitRule, limitRuleRows | 2 |
| 28 | Three data flows, from Dotcare | A Dataflow brings the figures from SQL, once a day. | The app keeps its own service lines, and the page calculates everything from them. Flow 1 loads 3 months of history once. Flow 2 loads this month and last month, 3 times a day. Flow 3 moves the 3 months on day 1 of each month. | engine.js: applyLoad, prepare | 1 |
| 29 | Checks of a load | A wrong load is visible to everybody at once. | When the patients or the charge of the month fall more than 20%, the load waits. An Admin accepts it with a note, or loads again. Until then the old figures stay. | engine.js: applyLoad | 1 |
| 30 | Late and cancelled charges: a load replaces the months | Nobody sees when an old day changes. | Dotcare sends no line ID. So each load gets all charges of this month and last month again, and replaces them. Late, changed and cancelled charges are right without extra work. A late charge goes to the month of its service date. Past days stay as they were shown. | engine.js: applyLoad, prepare | 1 |
| 31 | New month and weights | Does not exist. | On 1 February the weights come from November, December and January. October stays saved. The table shows the old and the new weights. | engine.js: monthlyResult, history | 1 |
| 32 | By diagnosis, or by service | Below a doctor there are only services. | Below a doctor, choose "By diagnosis, then services" or "By service". Both give the same total. | engine.js: rows | 5 |
| 33 | Filters for dates and visit type | Only one day can be chosen. | Choose the first day, and examination or follow-up. The table then shows amounts only. | engine.js: totals, rows | 5 |
| 34 | Nights from the room lines | Nights come from a separate count. | One room line for one date is one night, in ICU or in the ward. A stay in both is split by date. | engine.js: prepare, nightsByPatient | 2 |
| 35 | Packages and one-day cases | Not shown apart. | Inpatient packages and one-day cases show in their own table, with cases and amount. They have no limit. | engine.js: groupOf, outsideRate | 3 |
| 36 | Patient list for two teams | Does not exist. | CRM and the Contact Center open the list from their own task: patient IDs only. | – | 7 |
| 37 | Bupa and Bupa Aramco are one account | A name that is not known is left out. | Each name of the insurer is mapped to an account. "BUPA" and "BUPA ARAMCO" are both the account bupa, with one limit. A patient with both counts once. | engine.js: prepare (accounts) | 1 |
| 39 | Usual charge of an invited patient | Not on the screen. | The reason of a task that brings more patients says what a new patient usually costs in each specialty of its list. It shows in Actions when the task waits for approval. The Admin chooses the specialties in the rule. In a campaign task, a specialty that is closed for campaigns is left out. | engine.js: usualCharge, campaignAdvice | 6 |
| 40 | The page calculates. Nothing calculated is saved | The figures come ready from SQL. | Each page reads the raw lines and calculates every figure. Only the raw lines, the settings, the alerts and the tasks are saved. From phase 6 only the background run makes alerts, tasks and the message. An old page cannot save a task or a rule. | engine.js: pageIsOld, applyLoad | 1 |
| 41 | Day by day, from the charge lines | The days come from SQL. | The page makes each day from the lines, with a mark on a busy day: more than 120% of the patients of a normal day. | engine.js: dayByDay | 5 |
| 42 | Alerts, and one message for each run | Each person sets subscriptions. The collective message is made by hand. | "Send an alert" is a line in THEN. After each run, one message goes to the Insurance Teams chat, with three parts: alerts, tasks sent to the teams, tasks that wait for approval. Only what is new. Nothing new: no message. The list of alerts stays behind the bell, with Acknowledge. | rules.js: alertsOf, alertsToRaise, messageRows | 6 |
| 43 | Less on each screen | Everything is open. Limit status is almost 3 screens long. | Limit status answers first: status, cause, forecast. The rest opens with "Show more" and "Show the figures per day". Drill-down has 8 columns, the others open with "More columns". Alerts open from the bell, the Dashboard from its icon. The loads are a part of System settings. | – | 5 |
| 44 | Monthly trend | Does not exist. | The average for each patient, for each month, beside the normal average. In the window of a target, and in "What drives the gap" with one icon. | engine.js: trend | 5 |

**Faults of the app today, to correct as well**

| Fault | What is right |
| --- | --- |
| The parts are about double the total | In the Drill-down, OPD plus ER was about two times the total charge on 27 Dec. Check first if patient rows are repeated in the load. |
| Two screens show different numbers of patients | Limit status and Patients must show the same number for the same day. |
| Rules cover all business units | They must cover AHJ only. |
| Old limit of 1,000 | Some actions still show it. Always read the limit from the rule of that date. |
| Amounts in alert messages | A team that may not see amounts must not get them in an email or Teams message. |

**The new Drill-down with target columns: five corrections**

The equation of the target is right. These five points are not right yet.

| # | What we saw | What it must be |
|---|---|---|
| 1 | Nothing is taken out | Take the excluded lines out of **both** sides: the charge of this month, and the past months that make the target. Example: 2,000 a patient, and 1,000 of it is chemotherapy. The actual is 1,000. If only the actual changes, the target of every specialty is wrong |
| 2 | – | Read **all** rows of the exclusion list. Dataverse gives 5,000 at a time, and the list has more. Codes are missing without an error |
| 3 | – | Medication above SAR 500 for one unit in INP and ICU is a setting, not a code. It needs the column Unit Price: 500.00 counts, 500.01 does not |
| 4 | All hospitals together. The normal average uses September and October only | Only AHJ, by Entity ID. The normal average uses the last 3 **full** months: in December these are September, October and November |
| 5 | The status compares with the limit, and starts from 1 patient | The status of a specialty or doctor compares with its **target**, and starts from 10 patients |

**Also missing in the table Service Line (export of 28 Dec):** Unit Price is empty in almost all rows, and Service Package ID in all rows. Without them the medication rule and the package stays cannot work. The months must be complete too: the normal average needs 3 full months.

**Import the exclusion list:** Service code is a text, never a number, so "0012" stays "0012". Columns of the file that are not in the table are left out. After the import, compare the number of rows with the file.

## 13. Questions for you

**About Dotcare.** Hussain asks IT and the claims team. The list, and what the code does until then, is in `reference/COLUMNS.md` part 7. The first question: which lines are room nights?

**About the tables**

1. Is one table Service Line, in place of Visit, Charge, Night stay, Doctor and Diagnosis, fine for you?
2. Is the ending `_v2` fine?
3. How many rows does one month have, and how long does the page need to read 4 months?

**About the build**

1. Is there an Azure subscription and a Premium licence for the background run? Who owns the flow?
2. May a flow post in the Teams chat of Insurance?
3. Is it fine to save the chosen specialties of a rule as names in one text field? The code compares names, so a code finds nobody. The other way is an extra table.
4. The drill-down of today shows about double the total. Was one day loaded twice?
5. Is the change of the page Limit rules (one table in place of two) small for you?
6. Your estimate for each phase, after phase 0.

## 14. Not decided yet

| Point | What we use until then |
|---|---|
| Codes of chemotherapy | None. The note "Chemotherapy not yet excluded" shows |
| What happens at 120% | A third status, nothing else |
| A patient with only cancelled charges | Does not count |
| ICU and ward on the same date | One night, in the unit of the last room line |
| A limit that changes in the month | Each day has its own limit. The month has the limit of the last day |
| How long lines with patient ID are kept | No real data before the privacy owner answers |

**Not now:** AI, targets for INP and ICU, the dashboard, other insurers, Arabic, and four rules: medication share, one large service, a doctor three months in a row, "at risk and nobody acts". The code can already calculate their figures.

## 15. Input checks: the acceptance list

**Business.** A wrong input must be stopped before it is saved, with a sentence that says what to do.

**Technical.** Call the same check in the page, and again on the server before you save. A page alone is not a lock. Each check returns the text for the user, or an empty text when all is fine. `code/test.js` tests each limit just below, exactly on, and just above.

**How to test a row:** *Given* an Admin has the form open, *when* they save the value of "Refused", *then* nothing is saved and the message shows. *When* they save the value of "Accepted", *then* it is saved, and the change is in the Activity log.

**Limit rules** (`problemOfLimitRule`, `limitRuleRows`). Example: today is 27 January 2027.

| Field | Rule | Refused | Accepted | Message |
|---|---|---|---|---|
| Limit | Above 0 | 0 | 0.01 | Limit must be above 0. |
| Warning from | Whole, 1 to 100% | 101 | 100 | Warning from: write a whole number from 1 to 100. |
| Over limit from | Whole, above Warning, up to 200% | 90 with Warning 90 | 100 | Over limit must be higher than Warning. |
| Above tolerance from | Whole, above Over limit, up to 300%. Empty = no such status | 100 with Over limit 100 | 120 | Above tolerance must be higher than Over limit. |
| Patients or nights needed | Whole, 1 or more | 50.5 | 50 | Patients or nights needed: write a whole number, 1 or more. |
| Busy day above | Whole, 101 to 1,000% | 100 | 101 | Busy day above: write a whole number from 101 to 1,000. |
| Valid from, new rule | Not in a closed month | 31 Dec 2026 | 1 Jan 2027, when no rule covers it | This month is closed. A rule starts on 1 Jan 2027 or later. |
| Dates | Two rules of one group never cover the same day | Starts 31 Jan, the other ends 31 Jan | Starts 1 Feb | LR-04 already covers these dates. Set its Valid to first. |
| Valid to | Not before Valid from. For a running rule: yesterday or later | 25 Jan | 26 Jan | Past days keep their limit. Valid to is yesterday or later. |
| **A number of a running rule** | It needs a date, today or later. The old rule ends the day before, and a new rule starts | No date, or 26 Jan | 27 Jan | This rule is running. From which date does the change count? |
| A rule that has ended | Cannot change | Any change | – | This rule has ended. Its days keep their limit. Add a new rule. |

**Scenario rules** (`problemOf` in `rules.js`, `savedByOther`)

| Field | Rule | Refused | Accepted | Message |
|---|---|---|---|---|
| Name | Not empty, and not the name of another rule. Spaces and capital letters make no difference | " over limit:  MOVE campaigns" | "Over limit: campaigns in Ramadan" | SR-01 has this name already. |
| WHEN | At least one ticked line, and no ticked line without a number | The 90 is deleted | 90 | Few patients needs a percent from 1 to 100. |
| Above target by | 0 to 1,000% | 1,001 | 1,000 | Write how far above the target, from 0 to 1,000. |
| Average in SAR | Whole, 1 to 100,000. Not together with the percent | 1,300.5 | 1,300 | Write the average in SAR, a whole number from 1 to 100,000. |
| THEN | At least one line. Each task has an action, a team and days | No team | Networking | Choose a team for "Increase campaign volume". |
| Due in | Whole, 1 to 999 days | 1.5 | 2 | "Due in" must be a whole number of days, from 1 to 999. |
| The same line twice | Same action, team and "For" | Twice Networking | Networking and CRM | "Increase campaign volume" for Networking is there twice. Use one line. |
| **Two Admins** | The second save is stopped. Read `changed_at` again just before you save | Admin B saved in between | Nobody did | Admin B saved this in the meantime. Cancel, and open it again. |

**Actions, teams and exclusion codes** (`problemOfAction`, `problemOfTeam`, `problemOfExclusion`)

| Field | Rule | Refused | Accepted | Message |
|---|---|---|---|---|
| Name of an action | 5 letters or more, and not there yet. Spaces and capital letters make no difference | "Review  specialty CHARGE" | "Call the patients" | This action is already there. |
| Name of a team | 2 letters or more, no comma, not there yet | "crm" | "Home Care" | This team is already there. |
| Address of a team | An email address, or a link that starts with https:// | "Teams chat" | team@example.test | Write an email address, or a link that starts with https://. |
| Manager of a team | Not empty | (empty) | Home Care manager | Write who is told when a task is late. |
| Exclusion code | 1 to 50 characters, and only once for one insurer. Small and capital letters are the same | "demo-h01" when DEMO-H01 is there | A new code | This code is already in the list: DEMO-H01, Chemotherapy drug (demo). |
| Service name, category | Not empty. A name has 200 characters or fewer | (empty) | MRI | Choose a category. |
| Excluded in OPD, ER, INP, ICU | Only Yes or No | Confirm | No | Write Yes or No for OPD, ER, INP and ICU. |

**Tasks** (`problemOfDue`, `mayMove` in `rules.js`)

| Field | Rule | Refused | Accepted | Message |
|---|---|---|---|---|
| Due date | Today or later | Yesterday | Today | The due date cannot be in the past. |
| The same task | Not twice for one item and team, while the first one waits, is open, or waits for its result check | A second one | After its result | ... is already open or waits, for approval or for its result check. |
| Note | Needed for Reject, Cancel and Not feasible | Only spaces | A sentence | Write a note. |

**System settings** (`problemOfSetting`)

| Settings | Rule |
|---|---|
| Load on hold when the month falls more than; more campaigns below | 1 to 100% |
| Usually above the specialty | 1 to 1,000% |
| Reminders, escalation, pause, show again, result check | Whole, 1 to 31 days |
| Days of the pace, first days of the month | Whole, 1 to 28 days |
| Warn before a limit rule ends | Whole, 1 to 90 days |
| Months for the weights | Whole, 1 to 12 |
| Data is late after | Whole, 1 to 24 hours |
| Try again: load, message | Whole, 1 to 5 times |
| Top number | Whole, 1 to 50 rows |
| Patients needed; CHECK warns above | Whole, 1 or more |
| Prices and reference amounts | Above 0. Only the patient review amount can be empty (= off) |
| Load times | Hours like 06:00, each once, the earliest first |

The **values** are in Settings. Only these **ranges** are fixed in the code, because outside of them a value can never be right.
