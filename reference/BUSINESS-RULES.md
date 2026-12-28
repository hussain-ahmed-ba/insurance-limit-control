# Business rules, scenarios and settings

Insurance Limit Control. Changed 27 Dec: own data from Dotcare, targets by weight (RULE-47 to RULE-58), calculation in the page, campaigns by the usual charge of an invited patient. Changed 28 Dec: the simple rule form (RULE-59 to RULE-69). The calculation of each figure is in MEASURES.md. Status: **DRAFT, not approved.**

**Words.** "Target today" is only the target by weight (RULE-49). The other daily figures are "Allowed a day" and "Highest average per new patient".

## 3. Business rules

### Amount and count
- **RULE-01** Limit total = unique patients in the month × limit. OPD and ER share it. Each patient counts once, when at least one charge is done and billed. DECIDED. A patient with only cancelled charges does not count. PROPOSED. Bupa and Bupa Aramco are one account. DECIDED. A limit that changes in the month: each day has its own limit, the month result has the limit of the last day. PROPOSED
- **RULE-02** Counted charge = company share − excluded charge. Only charges that are done and billed. Example: a service costs 1,000, the patient pays 10%, so 900 counts. DECIDED. Charges that are done but not billed show apart, as "Not billed yet". PROPOSED. The amount that counts is a setting: company share, or the net amount before patient share. PROPOSED
- **RULE-03** Average = counted charge ÷ unique patients. Loss = the part above the limit total. Months are not netted. DECIDED
- **RULE-04** A patient who came only for chemotherapy still counts as a patient. DECIDED
- **RULE-05** An excluded item stays visible, marked "Not in limit" with its reason. DECIDED

### Exclusions
- **RULE-06** OPD and ER: only chemotherapy is excluded: drugs, preparation and administration. DECIDED.
- **RULE-07** OPD packages, pre-operative services, MRI, CT, medication and follow-up count in OPD and ER. DECIDED. Surgical packages count until Insurance confirms
- **RULE-08** INP and ICU: some services are not covered by the daily rate. Insurance gives the list, by code. They are not in the limit. DECIDED
- **RULE-09** Medication is excluded in INP and ICU when the **contract unit price is above {500}**. Exactly {500} is not excluded. Working value: a unit is the pack. "Above 500, inpatient only" DECIDED. If the price is for a day or for a pack is OPEN
- **RULE-10** Some kinds of stay have no limit a night, for example day cases and package stays. Insurance gives the list. DECIDED
- **RULE-11** Exclusion uses the service or product code, never words in a name. PROPOSED
- **RULE-12** Each code has an insurer, a limit group, a start date, and an end date if needed. A code counts as excluded only when it is Approved. PROPOSED

### Allowed a day and forecast
- **RULE-13** Expected patients = patients so far + new patients a day × days left. DECIDED. There are two paces: the last 7 full days, and since day 1. The screen shows both. "Expected" in rules and alerts is the worse one, with the higher expected used %. PROPOSED
- **RULE-14** Allowed a day = (limit × expected patients − counted charge) ÷ days left. DECIDED
- **RULE-15** Highest average per new patient = the same amount left ÷ expected new patients. It must also cover returning patients. DECIDED
- **RULE-16** When nothing is left, show the smallest loss still possible = counted charge − limit × expected patients. PROPOSED
- **RULE-17** The last full day is "Met" when its charge was at or below the allowed amount calculated the day before. Otherwise "Missed". PROPOSED
- **RULE-18** For the first {7} days of a month, use last month's pace and say so. PROPOSED

### Status and care
- **RULE-19** Warning from {90%}. Over limit from {100%}. Above tolerance from {120%}. All three are read from the limit rule. Loss starts at {100%}. 90 DECIDED, 100 DECIDED, 120 DECIDED; what happens at 120 is OPEN. The exact figure decides, not the rounded one on the screen: 99.996% is still Warning. PROPOSED
- **RULE-20** Necessary or emergency care is never delayed, denied or restricted. DECIDED
- **RULE-21** An action is sent after Insurance approves it, or at once when its rule says so (RULE-42). DECIDED. This replaces "a person approves every action" of the older stories
- **RULE-22** Doctor figures start a review. They are not caps. DECIDED

### Scenario rules
- **RULE-23** A rule has a name, a limit group, a WHEN part (RULE-59, 60) and one or more THEN lines (RULE-61). Each line is a task or an alert. A task line has its own team, due days and sending. DECIDED
- **RULE-24** A rule is On or Off. "Save, keep it off" and "Save and switch on" are the two ways to save a new rule. CHECK in the form shows what it does with the latest figures (RULE-62). DECIDED
- **RULE-25** A scenario is switched off, never deleted. Every change is logged. PROPOSED, same as limit rules
- **RULE-26** The same action to the same team for the same item is not suggested twice while one is Suggested or open. This is also true when two rules, or two actions of one rule, ask for it. An open task for the whole account covers each specialty. DECIDED; the last two sentences are PROPOSED. RULE-34 makes this longer
- **RULE-27** A rejected suggestion does not return for {7} days. PROPOSED
- **RULE-28** Opposite actions on one item, from two rules or from one rule: show both together and approve or send neither until Insurance chooses. The other one becomes Rejected. PROPOSED

### Limits, campaigns and tasks (added 27 Dec)
- **RULE-29** The Bupa limit checks the account. The target today checks a department, a specialty or a doctor, and it may be above or below the Bupa limit. DECIDED. It is calculated by RULE-49. Nobody types it. This replaces the own limits typed by hand
- **RULE-30** The target today decides if there is a review. Which specialties get more or fewer campaigns stands in the rule: the Admin chooses the names, and only specialties that are open to campaigns count. The **usual charge of an invited patient** shows in the reason of a task that brings new patients, and decides nothing. DECIDED. This replaces the campaign advice of 27 Dec: the table below is kept for a later fixed rule
- **RULE-31** When a rule names no specialty or doctor, the app takes the {5} with the largest amount above target. Names that the Admin chose are never cut. DECIDED for the largest amount; the second sentence is PROPOSED
- **RULE-32** Networking (sales: corporate, community, events) brings new patients. CRM (retention campaigns) invites back patients who did not come this month. Each team gets its own task. DECIDED. A task for two teams is two lines of the rule. If all chosen specialties are closed to campaigns, there is no task, and CHECK says why. PROPOSED
- **RULE-33** When patients are few, the Contact Center gets a task to offer another date for follow-ups. The task says: "Only non-urgent visits, and only when the physician agrees." The app does not check if the team does it. DECIDED. The patient list is in the app, RULE-58
- **RULE-34** The same action for the same item is not suggested again until its result check is finished. After Rejected, Not feasible or Cancelled, it does not return for {7} days. PROPOSED
- **RULE-35** The result check measures the level that the action is meant to change. Doctor review = that doctor's average. Specialty review = that specialty's average. Campaigns, invitations and follow-ups = the account average. The account average always shows beside it, for information only. Campaign actions of a rule also show new patients a day in each specialty, before and after, for information only. DECIDED. It compares the expected month-end average before and after the action, for the same month, or the final average if that month has ended. Lower = "Improved". Equal or higher = "No improvement". Other actions use the measure of their action type (DATA.md 4.3). PROPOSED
- **RULE-36** At month end, suggestions and drafts expire. Sent actions continue. PROPOSED
- **RULE-37** A patient who visits two specialties counts once for Bupa and once in each specialty. DECIDED. The old balance of own limits is not needed: the targets always add up to the limit (RULE-50)
- **RULE-38** Data is late when the last planned load is not Complete within {2} hours after its time. Before that, the app shows the last figures with their date. Late data gives no suggestions. DECIDED; the 2 hours are PROPOSED. If the load arrives later, the figures update, and the rules run at once. PROPOSED
- **RULE-39** When chemotherapy codes are approved, the current month is recalculated from day 1 and logged. Past days show the new figure, and the old one stays in the log. This is the only case that changes past days. PROPOSED. Alerts that were sent stay in the history. Until codes are approved, the screen says "Chemotherapy not yet excluded". DECIDED
- **RULE-40** Doctor names show on screens and in messages, for all teams, also in the collective Teams message. DECIDED. A message never holds a patient name or patient ID. DECIDED
- **RULE-41** If only the email or only the Teams message fails, only that one is sent again. The follow-up continues. PROPOSED
- **RULE-42** The rules run after every load that is Complete, and when an Admin changes a rule, a limit or a code. Each task line has a mark "Sending": "Without approval" or "With approval". The mark decides. Tasks about a doctor, for HR or about follow-ups always need approval, and an Admin cannot change that. DECIDED. A new line starts with "With approval". An action with an opposite action is never sent at once. PROPOSED
- **RULE-43** Each owner team has its own view: only its own sent tasks, with the reason and the due date. The team records Acknowledged, In progress, Done, or Not feasible with a note. Only Insurance can cancel or open an action again. DECIDED. This replaces "owner teams have no access". HR sees a task only after Clinical Governance confirms a problem. The team view shows no SAR amounts. PROPOSED. Only CRM and the Contact Center can open a patient list, RULE-58

- **RULE-44** Not used any more. It was the plan of the month with planned patients. The target now follows the real patients (RULE-49). Hussain, 27 Dec
- **RULE-45** Not used any more. It was the list of minimum days and alternatives. Nobody had confirmed it. Removed by Hussain, 28 Dec
- **RULE-46** Not built now (Hussain, 28 Dec). It was the question to Clinical Governance before an HR review

### The simple rule form (28 Dec)

This replaces the long form of 27 Dec with groups, AND, OR and counts. "This OR that" = two rules.

- **RULE-59** WHEN has three lines. The Admin ticks one, two or three. Every ticked line must be true. DECIDED
- **RULE-60** The three lines. DECIDED; the cases on the limit are PROPOSED:
  - **Account:** the status is Warning, Over limit or Above tolerance "or worse", now or expected at month end. The percentages come from the limit rule.
  - **Specialty or doctor:** any of the chosen names, or any at all, is above its target by {n}% or more. Exactly {n}% counts. With 0, only above the target counts, not exactly on it. **Or** its average is a direct number of SAR a patient or more, for example 1,300; exactly 1,300 counts (Hussain, 28 Dec). One of the two, never both. Fewer than {10} patients: not looked at.
  - **Few patients:** fewer than {n}% of the patients of the same day last month. Exactly {n}% does not count. If last month is not known, the line is not true.
  - INP and ICU: only the account line, because they have no targets.
- **RULE-61** Each THEN line is for: the ones that WHEN found, chosen specialties, or the whole account. A campaign action goes only to specialties that are open to campaigns. A task about campaigns or new patients is one task with a list of specialties. All others are one task for each item. DECIDED for the list; the rest is PROPOSED
- **RULE-62** CHECK is beside the form and changes while the Admin types: is the rule true now, who is found, who is left out and why, which tasks and alerts it makes, and which of them are sent when it is saved. A task that is already there is marked "not repeated". Nothing is saved or sent before Save. DECIDED
- **RULE-63** A new rule starts empty, or as a copy of another rule. There are no ready-made rules. The rules SR-01 to SR-14 are **examples**. PROPOSED
- **RULE-64** Not used any more. It was "some days in a row". Hussain, 28 Dec
- **RULE-65** Not used any more. It was the order for rules that check open tasks
- **RULE-66** Not built now. It was "At risk, and nobody acts". Hussain, 28 Dec
- **RULE-67** An Admin can add an action and a team. An added action always needs approval. An added team gets its own role and sees only its own tasks. PROPOSED
- **RULE-68** Not used any more. When a task did not help, the user switches the rule off. Hussain, 28 Dec
- **RULE-69** An alert is a row in the message to the Insurance Teams chat: no approval, no due date. DECIDED. The same alert comes once a month for each item, also when two rules ask for it, and again only when the status is worse. PROPOSED
- **RULE-71** Alerts are made before the tasks of the same run. After each run with something new, **one message** goes to the Insurance Teams chat: Alerts, Sent to the teams, Waits for your approval. DECIDED. It shows patients, charge, average, limit or target, and the name of a doctor, but no patient ID. A run with nothing new sends no message. PROPOSED. Each team also gets one message with its own new tasks, without amounts

### Own data (added 27 Dec)

- **RULE-47** Three data flows. **History:** loads the last {3} full months once, for the weights. **Today:** {3} times a day, loads all lines of the current month and of last month, and **replaces** these two months. **New month:** on day 1 the {3} months for the weights move by one. No month is deleted. DECIDED for the three flows; replacing is PROPOSED, because Dotcare sends no line ID. BI is not part of the data and not on a screen. It is a check outside the app, by Hussain and Akmal. DECIDED
- **RULE-48** A load is safe. PROPOSED:
  - Figures change only when the load is Complete. If it stops in the middle, nothing changes.
  - A load never adds to the old lines. It replaces the whole month, so nothing counts twice. Two equal services on one day both count. Two loads never run at the same time: the second one waits.
  - The number of lines must be the number that Dotcare says it sent. Otherwise the load is Failed.
  - A cancelled or changed line is right after the next load, because the month is replaced. Past days keep the figures that they showed.
  - A late charge belongs to the month of its service date. If that month is one of the {3}, the weights are calculated again. A charge that comes later than last month needs a new history load by an Admin.
  - A load that is empty, or where the patients or the charge of the month fall more than {20%} against the load before, goes **On hold**. Each month is compared with itself, so an empty day 1 is normal. An Admin accepts a fall with a note, or loads again.
  - A failed load is tried {1} time again. Then an Admin and Akmal are told, "Data is late" shows, and the last good figures stay.
- **RULE-53** The page calculates each figure from the saved lines when it opens (CALCULATION-FLOW.md). DECIDED. The first user of Insurance or an Admin after a load also saves the results, once. PROPOSED. Status, average and target use everything that is loaded. The pace, the forecast, the normal pace of patients and "Met or Missed" use **full days** only. A day changes by the time of Saudi Arabia. PROPOSED

### Target today (added 27 Dec)

- **RULE-49** DECIDED. Five steps:

| Step | Name | Calculation | Example |
|---|---|---|---|
| 1 | Normal average | Counted charge ÷ patients, over the last {3} full months. Patients are counted for each month | 480,000 ÷ 300 = 1,600 |
| 2 | Normal charge | Patients so far this month × normal average | 50 × 1,600 = 80,000 |
| 3 | Weight | Normal charge ÷ normal charge of all specialties | 80,000 ÷ 184,000 = 43.48% |
| 4 | **Target today** | Weight × limit total ÷ patients of the specialty | 43.48% × 172,500 ÷ 50 = 1,500 |
| 5 | Plus or minus | Counted charge of this month − target today × patients | 85,000 − 75,000 = +10,000 |

  The counted charge of this month is only in step 5. If it were also in the weight, every specialty would show the same used %, and nobody would stand out. Patients are the real number so far, never a forecast. Everything is calculated again at each load
- **RULE-50** The split goes in steps: limit total → OPD and ER → specialty → doctor. Each level adds up to the level above. OPD and ER keep one shared limit of 1,150, and each has a target as a benchmark. A specialty that works in OPD and in ER has one row in each. Only for OPD and ER now. INP and ICU later, by nights. DECIDED
- **RULE-51** Normal average. A doctor uses the own history, also when it is high. DECIDED. Then the screen shows "Usually above the specialty" when the normal average is more than {20%} above the one of the specialty. PROPOSED. A new doctor, or one with fewer than {10} patients in the {3} months, uses the normal average of the specialty. DECIDED; the {10} is PROPOSED. A new specialty uses the one of the department. PROPOSED. Approved exclusion codes count for all {3} months, also when a code starts later. Otherwise chemotherapy of October moves the target of January. PROPOSED
- **RULE-52** A review starts when the average is above the target today. "Against its own normal" shows as a reason: it says if the specialty or doctor really changed. DECIDED. A row with fewer than {10} patients shows its target, but no status and no review. Alerts: RULE-69. An alert keeps the figure of that day, because the target moves. PROPOSED
- **RULE-54** A charge belongs to the doctor who **ordered** it, not to the doctor who did it. DECIDED. The specialty of a charge is the specialty of that doctor. Otherwise the doctors do not add up to their specialty. PROPOSED

### Nights, packages and diagnosis (added 27 Dec)

- **RULE-55** Nights come from the room lines. One room line for one date is one night, in ICU or in the ward. A line with a quantity of 3 is 3 nights, each on its own date with a third of the amount. A stay in both is split by the date of each line, never by an average. Both on one date: the last room line of that day. The number of nights that Dotcare sends is only a check. PROPOSED
- **RULE-56** Inpatient packages and one-day cases are not in the daily rate (RULE-10). They show apart, with the amount and the number of cases, without a limit. OPD packages stay in OPD and ER (RULE-07). PROPOSED
- **RULE-57** Below a doctor, the user chooses "By diagnosis, then services" or "By service". The link is the main diagnosis of the visit. A visit without one goes to "No diagnosis". Both ways give the same total. Rows of a diagnosis or a service have no target and no status. The filters for dates and visit type show amounts only, without status, because 1,150 is for the whole month and all visits. DECIDED for the two ways and the filters; the rest is PROPOSED
- **RULE-70** INP and ICU: the limit a night, the nights, the forecast, the status and the alerts are only for the account. A row of a specialty, doctor or service shows its counted charge, its share and what is not in the limit. It has no average, no nights and no status, because a night belongs to the whole stay: two specialties of one stay would both count it. For now CCU counts in the ICU group, as in the app of today. PROPOSED
- **RULE-58** The patient list for invitations and follow-ups is in the app, with patient IDs only. CRM and the Contact Center open it from their own task. Insurance and Admins can open it too, because they already see patient IDs on the screen Patients. No other team. PROPOSED. It changes Invite = came last month and not this month, in the specialties of the task. Follow-up = 2 days visited or more this month, in the specialty of the task. PROPOSED

**Campaign advice of 27 Dec. No rule uses it now.** Only specialties with at least {10} patients.

**Campaigns.** Usual charge of an invited patient = what a patient usually costs who comes for the first time this month from today on. The app takes it from the last {3} full months (MEASURES.md). Only for a specialty that is open to campaigns.

| Usual charge of an invited patient | Campaigns | Example, limit 1,150 |
|---|---|---|
| Below {80%} of the Bupa limit | More, also when the specialty is above its target or above the Bupa limit | 662 |
| From {80%} up to and with 100% | No change | 1,094 |
| Above the Bupa limit | Fewer | 1,374 |
| Not known, or closed to campaigns | No change | |

**Reviews**

| Average of the specialty | Review |
|---|---|
| Within its target | No |
| Above its target | Yes |

Why: the limit is an average for each patient, and it starts again each month. A patient who did not come this month adds one more limit amount. If this patient costs less than the limit, the account average goes down.

**Old table.** Until 27 Dec the average of the specialty decided, with a lower limit of 20%. Both are not used any more.

### States of an action (added 27 Dec)

| State | Meaning | Moves to | Who |
|---|---|---|---|
| Suggested | The app proposes it. Nothing is sent. A task added by hand waits here too. A line "Without approval" skips this state | Open (approved and sent in one step), Rejected, Expired | Insurance; the app for Expired |
| Open | Sent to the owner team | Acknowledged, In progress, Done, Not feasible, Cancelled | The owner team, or Insurance. Only Insurance can cancel |
| Acknowledged | The team has seen it | In progress, Done, Not feasible, Cancelled | The owner team, or Insurance |
| In progress | The team works on it | Done, Not feasible, Cancelled | The owner team, or Insurance |
| Done | The team finished. It waits for the result check | Improved, No improvement. Before the check, Insurance can open it again at once, with a new due date | The app; Insurance to reopen |
| Done, Improved | Ending | | |
| Done, No improvement | Ending. Insurance decides the next step, and the action may be suggested again | | |
| Not feasible | Ending. A note is needed | | |
| Rejected | Ending. A note is needed | | |
| Expired | Ending. The reason is gone, or the month ended before it was sent | | |
| Cancelled | Ending. Sent by mistake. A note is needed, and the team is told | | |

**States of a load** (RULE-48). PROPOSED

| State | Meaning | Moves to | Who |
|---|---|---|---|
| Waiting | It is planned, or another load is running | Running | The app |
| Running | Lines come in. Nobody sees them yet | Complete, On hold, Failed | The app |
| Complete | Ending. All figures are calculated again and the rules run | | |
| On hold | The figures fell too much, or the load is empty. The old figures stay | Complete, with a note. An empty load only: Running again | An Admin |
| Failed | It stopped. The old figures stay | Running again, {1} time by the app, then by an Admin | The app, then an Admin |

"Overdue" and "Send failed" are marks on an open action, not states. Only Done, Not feasible and Cancelled are final answers. Acknowledged and In progress do not stop the reminders. Each owner team records its answers in its own view (RULE-43). Suggested, Expired, Cancelled and the reopening are PROPOSED. The states Draft and Removed ended on 28 Dec, because approving sends the task at once.

## 4. SCENARIOS

### 4a. The example rules

**These are examples, not approved rules.** The percentages, actions, teams and marks are invented to show how the form works. An Admin sets the real ones on the page Scenario rules. Values in {brackets} live in Settings; see 4c below.

| # | Rule | WHEN | THEN | Before 28 Dec |
|---|---|---|---|---|
| SR-01 | Over limit: move campaigns | Account Over limit or worse, now AND any of Cardiology, Orthopedics 30% or more above target | More campaigns, Dermatology, Networking, 2 days, without approval. Another date for non-urgent follow-ups, the ones found, Contact Center, 1 day, with approval (fixed). Alert, whole account | SCN-01, SCN-08 |
| SR-02 | Expensive specialties above target: fewer campaigns | Account Over limit or worse, now AND any of Cardiology, Internal Medicine, Orthopedics 10% or more above target | Fewer campaigns, the ones found, Networking and CRM (two lines), 2 days, without approval | SCN-03 |
| SR-03 | Few patients: invite back | Account Warning or worse, now AND fewer than 90% of the patients of the same day last month | Invite patients who did not come this month, three chosen specialties, CRM, 2 days, without approval | SCN-02 |
| SR-04 | Specialty above its target | Account Warning or worse, now AND any specialty above its target | Review specialty charge, the ones found, OPD Coordinators, 3 days, with approval | SCN-13 |
| SR-05 | Doctor above the target | Account Warning or worse, now AND any doctor 20% or more above the target | Review of requested services, the ones found, Medical Audit and Insurance, 3 days, with approval (fixed) | SCN-04 |
| SR-06 | Status of the account | Account Warning or worse, now | Alert, whole account | SCN-16 |
| SR-07 | Expected status of the account | Account Warning or worse, expected | Alert, whole account | SCN-17 |
| SR-08 | Followed specialties above target | Any of four chosen specialties above its target | Alert, the ones found | SCN-18 |
| SR-09 | Followed doctor above target | One chosen doctor above the target | Alert, the ones found | SCN-19 |
| SR-10, 11 | INP: status, expected status | Account Warning or worse, now; expected | Alert, whole account | SCN-20, 21 |
| SR-12, 13 | ICU: status, expected status | Account Warning or worse, now; expected | Alert, whole account | SCN-22, 23 |
| SR-14 | INP over the limit a night. **Off** | Account Over limit or worse, now | Check exclusions first, then length of stay, whole account, Insurance and Bed Management, 3 days, with approval | SCN-12 |

"Decrease booking" is written as "Offer another date for non-urgent follow-ups, when the physician agrees". Nobody is refused (RULE-20, RULE-33).

**Not in the form**

| Before | What happens now |
|---|---|
| SCN-05 One large service, SCN-06 Medication share rises, SCN-11 Ordering problem for 3 months, SCN-15 At risk and nobody acts | Not built now. Later perhaps fixed rules in the code, never rows that an Admin changes (Hussain, 28 Dec) |
| SCN-07 One patient passes the review amount | Status only, not a rule. It waits for the amount |
| SCN-14 Own limits do not balance | Removed on 27 Dec: the targets always balance |

### 4e. Business situations, and how to set up each

| # | Situation | How |
|---|---|---|
| 1 | The account is near or over the limit now | Account line, now |
| 2 | It will be over at month end | Account line, expected |
| 3 | Chosen specialties are far above target | Specialty line with names and a percent |
| 4 | Any specialty, or any doctor, is above target | Specialty or doctor line without names |
| 5 | Few patients | Few patients line |
| 6 | Two things together | Tick two or three lines |
| 7 | One thing or another | Two rules |
| 8 | Several teams must act | One THEN line for each team |
| 9 | Only tell Insurance | An alert line |
| 10 | INP or ICU over the limit a night | Limit group INP or ICU, account line |
| 11 | A new kind of action, or a new team | Actions and teams, RULE-67 |

**Not possible with the form, on purpose:** specialties or doctors of INP and ICU (no target), a diagnosis (no target), a share of all specialties, days in a row, days left in the month, medication share, one service, months in a row. Hussain chose the simple form on 28 Dec.

### 4d. Action flow

The full pseudocode is in ACTION-FLOW.md. In short:

1. No active limit rule, late data, a load on hold or fewer than {50} patients: no suggestions, and the screen says why.
2. Each rule that is On is checked alone. Every ticked line of WHEN must be true.
3. Alerts come first, then the tasks. The order of the rules does not change the result: all tasks are known first, and the same task is made only once.
4. Specialties are checked also when patients are few, because fewer patients alone do not raise an average per patient. Doctors are checked also when no specialty is above its target. This is so because each rule is checked alone.
5. At the end, one message goes to the Insurance Teams chat, only when something is new (RULE-71).

**New data:** see DATA.md. Patients up to the same day last month; services a patient; days visited in the month.

### 4b. Journeys with their exceptions

**J1. Morning check.** Insurance opens Limit status. The system shows counted charge, excluded charge, the amount allowed a day, and the specialties behind the gap. Targets shows the target today of each department, specialty and doctor.
- Data is late (RULE-38): a warning shows with the date of the last figures, and no suggestion is made.
- A load is On hold: the last good figures stay, and no suggestion is made.
- Today is not a full day: the status counts it, the forecast does not (RULE-53).
- Fewer than {50} patients: "Not enough data", no suggestion.
- No active limit rule: "No rule", with a link for the Admin.
- Limit rule ends within {14} days: a warning to the Admin.
- Chemotherapy codes not approved yet: the note "Chemotherapy not yet excluded" shows.
- Nothing left: the smallest loss still possible replaces "None left".

**J2. Review suggestions.** This journey is for tasks "With approval". Tasks "Without approval" go straight to J3. Insurance opens Actions and reads why each was made. It can change the due date or the text. Then it ticks one or many tasks and approves them with one confirmation, or rejects them with a note. Approving sends them: there is no second step. "Select all" leaves out tasks about a doctor, HR and follow-ups, and tasks with an opposite action. They are ticked one by one (PROPOSED).
- Same action already open: not suggested.
- Two opposite suggestions: shown together. Neither can be approved or sent until Insurance chooses one (RULE-28).
- Not reviewed after {1} working day: Insurance gets a reminder, and it stays Suggested.
- The reason is gone, or the month ended: Expired.
- Two people decide on the same suggestion: the first decision counts, and the second person sees it. PROPOSED
- Send fails: retry {1} time, then marked "Send failed". Only the failed message is sent again.
- Leaves midway: nothing is lost.

**J3. Follow an action.** Owner team receives one email and one Teams message. The task also shows in the team's own view, where the team records its answer. A reminder goes {1} day before the due date. If overdue by {2} days, the escalation role is told. It then comes back to the top of the Insurance list every {7} days until Insurance closes it.
- Not feasible: a note is required.
- Acknowledged or In progress: saved, but the reminders and the escalation go on until a final answer.
- Done: the result is checked after {7} days, by the average it is meant to change (RULE-35). If that average did not fall, the action is marked "No improvement" and Insurance decides the next step.
- Done by mistake: before the result check, Insurance can open it again. It works at once and needs a new due date. The team is told. PROPOSED
- Sent by mistake: Cancelled with a note, and the team is told.
- A new month starts: sent actions continue (RULE-36).
- Reminder fails: shown in the Activity log.

**J4. Change the exclusion list.** Admin adds or imports codes. A second person approves. They apply from their start date.
- Duplicate code for the same insurer, group and dates: blocked, and the existing row is named.
- Unknown code: listed as "Not found in Dotcare", not applied.
- Code with no category: listed for correction, still counted.
- Added by mistake: set an end date, or reject it before approval.
- Chemotherapy code approved: the current month is recalculated from day 1 (RULE-39). The code must be valid from day 1.
- Other codes: past days keep the result of that day. Closed months keep their result too. Only their normal average, for the weights, is calculated again with every approved code (RULE-51). Refunds after month end are OPEN.

**J5. Build or change a rule.** The Admin chooses Add rule, Edit or Copy. The Admin ticks the WHEN lines, fills the THEN lines, reads CHECK, and chooses "Save, keep it off" or "Save and switch on". For a rule that is On: "Save" or "Save and switch off".
- No name, no ticked line, no THEN line, or an empty action, team, name or number: cannot be saved, and the form says what is missing.
- An action for "the ones found", but the specialty or doctor line is not ticked: "For" stays, and the rule cannot be saved. The form says: tick the line, or change "For".
- A ticked line without a number: cannot be saved. It is never saved as "not ticked".
- The same action, team and "For" twice in one rule: cannot be saved.
- INP or ICU: only the account line and the whole account.
- A chosen specialty or doctor has no patients this month, or fewer than {10}: it is left out, and CHECK names it with the reason.
- All chosen specialties are closed to campaigns: no task, and CHECK says so.
- True in the morning and not at noon: tasks that were not sent expire. Sent tasks go on. If it is true again later, the task is suggested again.
- True at every load: the task is made once (RULE-26, RULE-34).
- Two rules want the opposite: shown together, and neither is sent (RULE-28).
- Cancel: nothing is kept. Leaving the page by the menu: the open form is still there.
- An action or team with a name that exists already: cannot be saved. A team without an address: cannot be saved.
- CHECK finds more than {20} tasks: a warning to narrow it.
- Another rule has the same name: cannot be saved. Spaces and capital letters make no difference.
- Someone else saved the rule in the meantime: the later save is stopped, and the form says who saved it.
- Insurance and Management can read the rules. Only an Admin can change them.

**J5a. Change a limit rule.** A number of a running rule needs a date, today or later. The old rule ends the day before, and a new rule starts, so past days keep their limit. DECIDED. A rule never starts in a closed month. DECIDED. Day 1 of this month is possible when no rule covers the days. PROPOSED

**J6. Change the amount that counts.** An Admin changes it in System settings. The app calculates the month, the targets and the history again from the lines. Past days that were saved keep their figure and the name of the amount that counted then.

**J7. A load.** The app replaces this month and last month with the new lines. The page counts everything again when it opens, and the rules run once for each load.

| Scenario | Ends as | Label |
|---|---|---|
| First history load, 3 full months | Weights ready | DECIDED |
| History has fewer than 3 full months | The app uses the full months it has, and says so | PROPOSED |
| Daily load, 3 times | New figures, targets, alerts and suggestions | DECIDED |
| Load is late or fails | Tried {1} time again, then "Data is late". Old figures stay | PROPOSED |
| Load stops in the middle | Nothing changes | PROPOSED |
| Load is empty, or the month falls more than {20%} | On hold. An Admin accepts the fall, or loads again. An empty load can only be loaded again | PROPOSED |
| Same load comes twice, or two loads at once | The month is replaced, so nothing changes. The second load waits | PROPOSED |
| Dotcare sends fewer lines than it says | Failed. Old figures stay | PROPOSED |
| Charge is done, not billed yet | Shown apart as "Not billed yet", does not count | DECIDED that it does not count (Hussain); the line is PROPOSED |
| Line cancelled or changed later | Month corrected and logged. Past days stay as they were shown | PROPOSED |
| Late charge for last month | Added to the month of the service. Weights calculated again | PROPOSED |
| Late charge for an older month | Comes only when an Admin loads the history again | PROPOSED |
| Unknown department or specialty | "Unmapped source values" in System settings. The line waits there and is not counted | DECIDED |
| New month | The 3 months move by one. System settings, part "Loads", shows old and new weights | DECIDED; the comparison is PROPOSED |
| Day 1, no patients yet | "Not enough data", no target | PROPOSED |

**J9. The page calculates.** PROPOSED, except the first row.

| Scenario | What the app does |
|---|---|
| A user opens the app | The page reads the lines, calculates and shows the figures. DECIDED |
| Nobody opens the app after a load | Figures are right at the next opening. Alerts, tasks and reminders wait. From phase 6 a background run does them |
| Two users open it at the same time | Both see the figures. The results are saved once |
| A page is still open from yesterday | Before saving or sending: "New figures are ready. Refresh" |
| An Admin changes a limit while others work | The others see "Settings changed. Refresh" before they can save |
| The user closes the page while it saves | "Complete" is written last. The next user starts again after 10 minutes |
| More than 5,000 lines | The page reads all parts, and compares the number with the load. If it is not equal: no new figures, and a message |
| The clock of the computer is wrong | The app uses the time of the load, in the time of Saudi Arabia |
| A day had no visitor | It is calculated at the next opening, with the mark "Calculated later" |
| Contact Center, CRM and other teams | They see saved tasks only. Their page never reads a charge line |

**J8. Read a target.** Insurance opens Targets or the Drill-down.
- New doctor, or few patients in the history: the normal average of the specialty, and the screen says so.
- New specialty: the normal average of the department.
- Fewer than {10} patients this month: the target shows, but no status.
- A visit without a diagnosis: the group "No diagnosis".
- A filter for dates or visit type is on: amounts only, no target and no status.
- Who sees it: Targets for all except the owner teams. The part "Loads" of System settings for Admins. Diagnosis for Insurance, Admins and Management. PROPOSED

### 4c. Values for Settings

| Value | First value | Label |
|---|---|---|
| Limit, OPD and ER | 1,150 from 1 Jan 2027 | DECIDED |
| Amount that counts | Company share | DECIDED |
| Limit a night, INP / ICU | 5,000 / 6,200 for now. An Admin can change them in Limit rules | DECIDED |
| Warning from | 90% | DECIDED |
| Over limit from | 100% | DECIDED |
| Above tolerance from | 120% | DECIDED; effect OPEN |
| Patients needed, rule / row | 50 / 10 | DECIDED |
| Medication unit price | 500 for a pack | DECIDED for Bupa; unit and direction to confirm |
| Top number | 5 | DECIDED |
| More campaigns: usual charge of an invited patient below | 80% of the limit | DECIDED. No rule uses it now |
| Patients needed for an own usual charge | 10, otherwise the normal average of the specialty | PROPOSED |
| Normal pace | Unique patients up to the same day last month. If last month was shorter, its last day. No data last month: this check is skipped, and the screen says so | PROPOSED |
| First days of the month on last month's pace | 7 | PROPOSED |
| Days of the recent pace ("last 7 days"), and of a normal day for the busy day | 7 | PROPOSED. The app of today uses 7 |
| CHECK warns when a rule makes more than | 20 tasks | PROPOSED |
| Rule ending warning | 14 days | PROPOSED |
| Review time for a suggestion | 1 working day | PROPOSED |
| Reminder / escalation | 1 day before / 2 days after | PROPOSED |
| Overdue action shown again | every 7 days | PROPOSED |
| Send again after a failure | 1 time | PROPOSED |
| Load times | 3 times a day: 06:00, 12:00 and 18:00, time of Saudi Arabia | 3 times: DECIDED; the hours are PROPOSED. Until the Dotcare API works, the daily refresh at 12:00 Egypt time goes on |
| Months for the weights | 3 full months | DECIDED |
| Load on hold, when the month falls more than | 20% | PROPOSED |
| Try a failed load again | 1 time | PROPOSED |
| Usually above the specialty, more than | 20% | PROPOSED |
| Patients in the history for an own normal average | 10 | PROPOSED |
| Late after | 2 hours after the time of a load | PROPOSED |
| Rules run | after every load, and after a change by an Admin | DECIDED |
| Percent above target, percent of few patients, status, due days, sending | in each rule, not in System settings | DECIDED |
| Result check | 7 days after Done | PROPOSED |
| Rejected suggestion pause | 7 days | PROPOSED |
| Patient review amount | empty | UNVERIFIED |
