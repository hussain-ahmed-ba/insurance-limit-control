# All measures: how each figure is calculated

Insurance Limit Control. 27 Dec 2026. Status: **DRAFT, not approved.** For Akmal and Hussain. All example figures are invented.

One card for each figure. The prototype shows the same cards: choose "Developer" above the app, then "How?" beside a figure. The steps, in the order in which the code runs, are in CALCULATION-FLOW.md. The code is in the folder `code/`.

## 1. Eight rules for every measure

1. **One place.** The page calculates a figure once, with `code/engine.js`. Screens, rules and messages use that result.
2. **Unique patients are counted again on each level.** Never add them up.
3. **No fixed value in the code.** Each limit, percentage and number of days comes from the limit rule or from System settings. In the cards they are in { }.
4. **Status, average and target use everything that is loaded.** Pace, forecast and "Met or missed" use full days only.
5. **The exact figure decides.** Rounding is only for the screen. 99.996% shows as 100.00% and is still Warning.
6. **Not known is not zero.** If a figure cannot be calculated, the screen shows "–", and a rule that checks it is not true.
7. **A credit is not a visit** (PROPOSED). A credit is a line with a minus. It lowers the charge. It adds no patient, no day visited, no visit, no service and no night.
8. **A line that waits or is not billed counts nowhere,** also not as a patient. The app checks "not billed" first, then "unknown department, specialty or contractor".

**Example A:** 100 patients, 125,000 eligible, 15,000 not in limit, limit 1,150. **Example B:** 400 patients, 480,000 counted, 35 new patients a day, 21 days left.

## 2. The cards

### Group: Load

#### Check of a load
- **Tells you:** If the new data is good enough to show
- **Equation:** Fall % = (patients of the old load − patients of the new load) ÷ patients of the old load × 100. The same for the charge
- **Example:** 851 patients before, 610 now: a fall of 28%. That is more than {20%}, so the load is On hold
- **Data:** All lines of this month and last month, number of lines that Dotcare says it sent
- **When:** At the end of each load, before anything is shown
- **Special cases:** An empty load is On hold. Missing lines: Failed. Day 1 of a month has no patients yet: that is normal, because each month is compared with itself
- **Today:** New
- **Screen:** System settings
- **Saved in:** Load run
- **Code:** engine.js: applyLoad

### Group: Month to date

#### Eligible charge
- **Tells you:** All charges of the month, before anything is taken out
- **Equation:** Sum of the company share of all lines that are done and billed
- **Example:** A: 125,000
- **Data:** Company share, line status, billed, department, service date
- **When:** After each load
- **Special cases:** Cancelled lines do not count. A credit has a minus and lowers the sum. An unknown department, specialty or contractor waits in "Map source values" and does not count. Inpatient packages and one-day cases are not in the INP charge: they have their own card
- **Today:** Changed: today it comes ready from SQL (Dataflow, once a day). New: the page adds up the Dotcare lines
- **Screen:** Limit status, as the total of Charge by type
- **Saved in:** Daily result
- **Code:** engine.js: prepare, totals

#### Not billed yet
- **Tells you:** Work that is done, and will count later
- **Equation:** Sum of the company share of all lines of this month that are done, but not billed. Only the chosen limit group: OPD and ER, INP, or ICU
- **Example:** 160 for one consultation. It is not in the counted charge
- **Data:** Company share, billed
- **When:** After each load
- **Special cases:** A patient with only such lines is not counted yet
- **Today:** New, PROPOSED
- **Screen:** Limit status, under Counted charge
- **Saved in:** Daily result
- **Code:** engine.js: prepare

#### Not in limit
- **Tells you:** What the contract leaves out of the limit
- **Equation:** Sum of the lines with an approved exclusion code, plus INP and ICU medication with a unit price above {500}
- **Example:** A: 15,000. A medication of 500.00 counts, one of 500.01 does not
- **Data:** Service code, list of exclusion codes, unit price, category, service date
- **When:** After each load, and when a code is approved
- **Special cases:** By code, never by words in a name. Only codes that are Approved and valid on the service date. For the last {3} full months, an approved code counts on every date, also before its first or after its last day. The patient still counts
- **Today:** New. Today everything counts
- **Screen:** Limit status, Drill-down
- **Saved in:** Daily result, and the reason on each line
- **Code:** engine.js: exclusionReason, totals

#### Counted charge
- **Tells you:** The amount that is compared with the limit
- **Equation:** Eligible charge − not in limit
- **Example:** A: 125,000 − 15,000 = 110,000
- **Data:** Eligible charge, not in limit
- **When:** After each load
- **Special cases:** Two equal services on one day both count. Every screen uses this same figure
- **Today:** Changed: the excluded items are taken out first
- **Screen:** Limit status, Drill-down, Patients
- **Saved in:** Daily result
- **Code:** engine.js: totals

#### Unique patients
- **Tells you:** How many different people came this month
- **Equation:** Number of different patient IDs with at least one line that counts: done, billed, and with a known department, specialty and contractor
- **Example:** One patient in OPD, ER and two specialties = 1
- **Data:** Patient ID, service date
- **When:** After each load
- **Special cases:** A patient with only chemotherapy counts. A patient with only cancelled lines does not (PROPOSED). A patient with only a credit does not (PROPOSED). Bupa and Bupa Aramco: one patient
- **Today:** Same count, from the Dotcare lines
- **Screen:** Limit status, Drill-down
- **Saved in:** Daily result
- **Code:** engine.js: totals

#### Nights
- **Tells you:** How many nights patients stayed in the ward (INP) or in ICU
- **Equation:** Number of different pairs of patient and date with a room line
- **Example:** ICU on 10 and 11 January, ward on 12, 13 and 14: 2 ICU nights and 3 ward nights
- **Data:** Room class, quantity, service date, department, patient ID
- **When:** After each load
- **Special cases:** One room line with quantity 3 = 3 nights, each on its own date and with a third of the amount. A stay over the month end: each night in its own month. ICU and ward on one date: one night, in the unit of the last room line of that day (PROPOSED). The amount of each line stays in the unit of that line. The department says if a line is INP or ICU
- **Today:** Changed: counted from the room lines
- **Screen:** Limit status, INP and ICU
- **Saved in:** Daily result
- **Code:** engine.js: prepare, nightsByPatient

#### Average
- **Tells you:** What one patient costs, or one night in INP and ICU
- **Equation:** Counted charge ÷ unique patients. INP and ICU: ÷ nights
- **Example:** A: 110,000 ÷ 100 = 1,100.00
- **Data:** Counted charge, unique patients or nights
- **When:** After each load
- **Special cases:** No patients: "–"
- **Today:** Same equation, with the new counted charge
- **Screen:** Limit status, Drill-down
- **Saved in:** Daily result
- **Code:** engine.js: summary

#### Limit total
- **Tells you:** How much Bupa allows for the patients who came
- **Equation:** Unique patients × limit. INP and ICU: nights × limit
- **Example:** A: 100 × 1,150 = 115,000
- **Data:** Unique patients or nights, limit rule of that day
- **When:** After each load, and when a limit changes
- **Special cases:** A limit that changes in the month: each day uses the limit of that day, the month result uses the limit of its last day (PROPOSED)
- **Today:** Same
- **Screen:** Limit status
- **Saved in:** Daily result
- **Code:** engine.js: limitRule, summary

#### Used %
- **Tells you:** How much of the limit is used
- **Equation:** Counted charge ÷ limit total × 100
- **Example:** A: 110,000 ÷ 115,000 = 95.7%
- **Data:** Counted charge, limit total
- **When:** After each load
- **Special cases:** No patients: "–"
- **Today:** Changed: the excluded items are taken out first
- **Screen:** Limit status, Alerts
- **Saved in:** Daily result
- **Code:** engine.js: summary

#### Room left
- **Tells you:** How much can still be charged for the patients who came
- **Equation:** Limit total − counted charge
- **Example:** A: 115,000 − 110,000 = 5,000
- **Data:** Limit total, counted charge
- **When:** After each load
- **Special cases:** Below 0: the card "Loss to date" shows instead
- **Today:** Same equation
- **Screen:** Limit status
- **Saved in:** Daily result
- **Code:** engine.js: summary

#### Loss to date
- **Tells you:** The part that Bupa does not pay
- **Equation:** Counted charge − limit total, when it is above 0
- **Example:** 5,000 patients, 6,325,000: 6,325,000 − 5,750,000 = 575,000
- **Data:** Counted charge, limit total
- **When:** After each load
- **Special cases:** It starts at 100%, not at 120%. Months are not added together: a good month does not pay for a bad one
- **Today:** Same equation
- **Screen:** Limit status
- **Saved in:** Daily result
- **Code:** engine.js: summary

#### Status
- **Tells you:** Where the month stands
- **Equation:** Used % below {90}: Within limit. From {90}: Warning. From {100}: Over limit. From {120}: Above tolerance
- **Example:** A: 95.7% = Warning
- **Data:** Used %, limit rule
- **When:** After each load, and when a limit rule changes
- **Special cases:** Fewer than {50} patients or nights: "Not enough data". The exact figure decides, not the rounded one
- **Today:** Changed: "Above tolerance" is new, and Warning starts at the level of the limit rule
- **Screen:** Limit status, Alerts
- **Saved in:** Daily result
- **Code:** engine.js: status

### Group: Day by day

#### Day by day
- **Tells you:** What happened on each day
- **Equation:** For each date: counted charge, patients of that day, and the average of the month until that day
- **Example:** 26 January: charge 41,200, 38 patients, average until then 1,344
- **Data:** Service date, counted charge, patient ID
- **When:** After each load
- **Special cases:** A patient who comes on two days is in both days, but once in the month. So the days do not add up to the month
- **Today:** Changed: the page calculates it from the lines. If nobody opened the app on a day, that day is still there
- **Screen:** Limit status, Day by day
- **Saved in:** Daily result, for the values as they were shown
- **Code:** engine.js: dayByDay

#### Busy day
- **Tells you:** That unusually many patients came
- **Equation:** Patients of the day ÷ average patients a day of the {7} days before × 100, above {120%}
- **Example:** 10 patients a day last week. 12 today = 120%: not busy. 13 = 130%: busy
- **Data:** Patients of each day, limit rule
- **When:** After each load
- **Special cases:** No mark on the first {7} days of the month, or when nobody came on the {7} days before. It is information, no alert and no task
- **Today:** Same idea, calculated by the page
- **Screen:** Limit status, Day by day
- **Saved in:** Not saved
- **Code:** engine.js: dayByDay

### Group: Until month end

Each figure in this group has two versions: with the pace of the **last {7} full days**, and with the pace **since day 1**. The screen shows both. The **worse** one, with the higher expected used %, is saved and is used by the rules. In the first {7} days of a month there is only one: the pace of last month. If there is no data of last month, "since day 1" is used from the start.

**Rounding:** expected patients is a whole number, and a half goes up. Expected new patients = expected patients − patients now, so it is a whole number too. Nothing else in this group is rounded.

#### New patients a day
- **Tells you:** How fast new patients come
- **Equation:** Last {7} days: (patients now − patients {7} days ago) ÷ {7}. Since day 1: patients now ÷ days
- **Example:** 600 now, 390 seven days ago: 210 ÷ 7 = 30 a day
- **Data:** Unique patients of full days
- **When:** After the first load of a day
- **Special cases:** Only patients who are new this month. A second visit adds nobody
- **Today:** Same
- **Screen:** Limit status, Month-end forecast
- **Saved in:** Daily result
- **Code:** engine.js: pace

#### Charge a day
- **Tells you:** How fast the charge grows
- **Equation:** Last {7} days: (charge now − charge {7} days ago) ÷ {7}. Since day 1: charge now ÷ days
- **Example:** 600,000 now, 300,000 seven days ago: 42,857 a day
- **Data:** Counted charge of full days
- **When:** After the first load of a day
- **Special cases:** Full days only
- **Today:** Changed: today "since day 1" is worked out backwards from the average and the rounded expected patients. That gives a small difference. The new way is charge ÷ days
- **Screen:** Limit status, Month-end forecast
- **Saved in:** Daily result
- **Code:** engine.js: pace

#### Expected patients
- **Tells you:** How many patients there will be at month end
- **Equation:** Patients now + new patients a day × days left, rounded to a whole patient
- **Example:** B: 400 + 35 × 21 = 1,135
- **Data:** Patients, new patients a day, days left
- **When:** After the first load of a day
- **Special cases:** Last day of the month: expected = now
- **Today:** Same
- **Screen:** Limit status, Month-end forecast
- **Saved in:** Daily result
- **Code:** engine.js: project

#### Expected charge
- **Tells you:** What the charge will be at month end
- **Equation:** Counted charge now + charge a day × days left
- **Example:** 600,000 + (300,000 ÷ 7) × 11 = 1,071,429
- **Data:** Counted charge, charge a day, days left
- **When:** After the first load of a day
- **Special cases:** Last day of the month: expected = now
- **Today:** Same
- **Screen:** Limit status, Month-end forecast
- **Saved in:** Daily result
- **Code:** engine.js: project

#### Expected used %
- **Tells you:** Where the month will end if nothing changes
- **Equation:** Expected charge ÷ (expected patients × limit) × 100. The expected status comes from it
- **Example:** 1,071,429 ÷ (930 × 1,150) = 100.2%, expected status Over limit
- **Data:** Expected charge, expected patients, limit rule
- **When:** After the first load of a day
- **Special cases:** The worse of the two paces is used for alerts and rules
- **Today:** Same equation. The choice of the worse pace is now written down
- **Screen:** Limit status, Alerts
- **Saved in:** Daily result
- **Code:** engine.js: project, forecast

#### At risk
- **Tells you:** If the account is near or over its limit. Kept for a later fixed rule
- **Equation:** Used % now, or expected used %, is {90%} or more
- **Example:** Used now 85%, expected 93%: at risk
- **Data:** Used %, expected used %, limit rule
- **When:** After each load
- **Special cases:** Fewer than {50} patients: not at risk
- **Today:** New
- **Screen:** None now
- **Saved in:** Daily result
- **Code:** engine.js: atRisk

#### Allowed a day
- **Tells you:** How much may be charged each day until month end
- **Equation:** (Limit × expected patients − counted charge) ÷ days left
- **Example:** B: (1,150 × 1,135 − 480,000) ÷ 21 = 39,297.62
- **Data:** Limit, expected patients, counted charge, days left
- **When:** After the first load of a day
- **Special cases:** Nothing left: "Smallest loss" shows instead. Last day: "–"
- **Today:** Same
- **Screen:** Limit status, Month-end forecast
- **Saved in:** Daily result
- **Code:** engine.js: project

#### Highest average per new patient
- **Tells you:** What a new patient may cost on average until month end
- **Equation:** (Limit × expected patients − counted charge) ÷ (expected patients − patients now)
- **Example:** B: 825,250 ÷ 735 = 1,122.79
- **Data:** The same as Allowed a day
- **When:** After the first load of a day
- **Special cases:** It must also cover patients who come back. No new patients expected: "–"
- **Today:** Same
- **Screen:** Limit status, Month-end forecast
- **Saved in:** Daily result
- **Code:** engine.js: project

#### Smallest loss
- **Tells you:** The loss that stays, also if nothing more is charged
- **Equation:** Counted charge − limit × expected patients, when it is above 0
- **Example:** 1,000 patients, 1,400,000, 40 new a day, 5 days left: 1,400,000 − 1,380,000 = 20,000
- **Data:** Counted charge, limit, expected patients
- **When:** After the first load of a day
- **Special cases:** More new patients than expected make it smaller
- **Today:** New. Today the screen says "None left"
- **Screen:** Limit status, Month-end forecast
- **Saved in:** Daily result
- **Code:** engine.js: project

#### Met or missed
- **Tells you:** If the last full day stayed within its amount
- **Equation:** Charge of the last full day ≤ "Allowed a day" that was calculated the day before = Met. Otherwise Missed
- **Example:** Allowed 39,298, charged 41,200: Missed
- **Data:** Charge of the last full day, allowed a day of the day before
- **When:** After the first load of a day
- **Special cases:** Day 1 has no day before: "–"
- **Today:** New
- **Screen:** Limit status, Month-end forecast
- **Saved in:** Daily result
- **Code:** engine.js: metOrMissed

#### New patients needed
- **Tells you:** How many new patients would clear the loss
- **Equation:** Loss ÷ (limit − usual charge of an invited patient), rounded up
- **Example:** Loss 130,000, usual charge 500: 130,000 ÷ 650 = 200
- **Data:** Loss, limit, usual charge of an invited patient
- **When:** When a task for more campaigns is made
- **Special cases:** The usual charge is at or above the limit: no figure, because more patients would not help
- **Today:** New
- **Screen:** Actions, in the reason of a task that brings more patients. It shows when the task waits for approval
- **Saved in:** Action, in the reason
- **Code:** engine.js: patientsNeeded. rules.js: patientsText

### Group: What is behind the figure

#### Charge by specialty
- **Tells you:** Which specialty, doctor or service makes the charge
- **Equation:** For each one: counted charge, patients, average, and share = its counted charge ÷ all counted charge × 100
- **Example:** Orthopedics 191,000 of 1,144,974 = 16.7%
- **Data:** Counted charge, patient ID, specialty, doctor, service code
- **When:** After each load
- **Special cases:** The charges add up to the total. The patients do not, because one patient can have two specialties. A charge belongs to the doctor who ordered it. INP and ICU: only charge and share. A stay with 6 nights in Internal Medicine and 4 in Orthopedics would give 10 nights to both
- **Today:** Changed: today OPD + ER is double the total. The new calculation counts each line once
- **Screen:** Limit status, Drill-down
- **Saved in:** Daily target
- **Code:** engine.js: rows

#### Against the Bupa limit
- **Tells you:** How far one specialty is above or below the Bupa limit
- **Equation:** Counted charge − patients × limit
- **Example:** 100 patients, 139,500: 139,500 − 115,000 = +24,500
- **Data:** Counted charge, patients, limit
- **When:** After each load
- **Special cases:** The limit is for the account, not for a specialty. So this is only a comparison. Not for INP and ICU: a night belongs to the whole stay, not to one specialty
- **Today:** Same
- **Screen:** Drill-down
- **Saved in:** Not saved
- **Code:** engine.js: rows

#### What drives the gap
- **Tells you:** Where to look first
- **Equation:** The {5} specialties with the largest amount above their target today
- **Example:** Orthopedics +24,500, Cardiology +18,000
- **Data:** Plus or minus of each specialty (Targets)
- **When:** After each load
- **Special cases:** Only specialties with {10} patients or more, and only those above. OPD and ER only: INP and ICU have no target yet, so Limit status shows "Charge by specialty" there
- **Today:** New
- **Screen:** Limit status
- **Saved in:** Not saved
- **Code:** engine.js: drivers

#### Charge by type
- **Tells you:** How much is lab, radiology, medication and so on
- **Equation:** Counted charge for each service category. Below it, the items not in the limit for each reason
- **Example:** Radiology 310,000. Not in limit, chemotherapy: 146,000
- **Data:** Service category, counted charge, reason
- **When:** After each load
- **Special cases:** All rows together = eligible charge
- **Today:** New
- **Screen:** Limit status
- **Saved in:** Monthly result, for the medication share
- **Code:** engine.js: byType

#### Services and visits a patient
- **Tells you:** If a doctor or specialty orders more than others
- **Equation:** Services: number of lines ÷ patients. Visits: number of visits ÷ patients
- **Example:** 90 lines for 30 patients = 3.0 services a patient
- **Data:** Lines, visit ID, patient ID
- **When:** After each load
- **Special cases:** The quantity does not count: 2 boxes on one line = 1 service. Lines that are not in the limit count here, because the doctor ordered them. A credit does not
- **Today:** New
- **Screen:** Drill-down
- **Saved in:** Daily target
- **Code:** engine.js: rows

#### By diagnosis or by service
- **Tells you:** What is behind a doctor's charge
- **Equation:** Counted charge, patients and quantity for each main diagnosis, or for each service
- **Example:** Knee pain 12,400 from 9 patients
- **Data:** Main diagnosis of the visit, service code
- **When:** When the user opens a doctor
- **Special cases:** No diagnosis: the row "No diagnosis". Both ways give the same total. No target and no status here
- **Today:** Changed: the diagnosis is new
- **Screen:** Drill-down
- **Saved in:** Not saved
- **Code:** engine.js: rows

#### Packages and one-day cases
- **Tells you:** Inpatient work that is not in the daily rate
- **Equation:** Number of visits and amount, for packages and for one-day cases
- **Example:** 1 package 9,600, 1 one-day case 2,800
- **Data:** Package code, visit type
- **When:** After each load
- **Special cases:** Only inpatient. OPD packages count in OPD and ER. No limit here, so the exclusion codes do not matter
- **Today:** New
- **Screen:** Limit status, INP
- **Saved in:** Daily result
- **Code:** engine.js: groupOf, outsideRate

### Group: Target today

Only for OPD and ER. Example C has three specialties with 50, 20 and 80 patients. Their normal averages are 1,600, 2,000 and 800. The cards show the first one. The full table is in part 3.

#### Normal average
- **Tells you:** What a patient of this specialty or doctor usually costs
- **Equation:** Counted charge ÷ patients, over the last {3} full months
- **Example:** C: 480,000 ÷ 300 = 1,600
- **Data:** Lines of the last {3} full months
- **When:** On day 1 of a month, and when a load or a code changes these months
- **Special cases:** Patients are counted for each month. Fewer than {10} patients in the history: the normal average of the level above, and the screen says so. The total has no level above: it is always its own. Approved exclusion codes are taken out of all {3} months
- **Today:** New
- **Screen:** Targets (click a name), Drill-down
- **Saved in:** Monthly result, one row for each month
- **Code:** engine.js: monthlyResult, history, targets

#### Normal charge
- **Tells you:** What the patients of this month would normally cost
- **Equation:** Patients of this month so far × normal average
- **Example:** C: 50 × 1,600 = 80,000
- **Data:** Patients, normal average
- **When:** After each load
- **Special cases:** The real charge of this month is not used here. Otherwise nobody would stand out
- **Today:** New
- **Screen:** Targets (click a name)
- **Saved in:** Daily target
- **Code:** engine.js: split

#### Weight
- **Tells you:** The fair part of the limit total for this specialty
- **Equation:** Normal charge ÷ normal charge of all in the same level
- **Example:** C: 80,000 ÷ 184,000 = 43.48%
- **Data:** Normal charge
- **When:** After each load
- **Special cases:** Targets shows the weight of the total: target charge ÷ limit total. The weights of one level add up to 100%. OPD and ER first, then the specialties inside each, then the doctors inside each specialty
- **Today:** New
- **Screen:** Targets
- **Saved in:** Daily target
- **Code:** engine.js: split

#### Target today
- **Tells you:** What a patient of this specialty or doctor may cost on average, so that the whole account stays within the limit
- **Equation:** Weight × limit total of the level above ÷ patients
- **Example:** C: 43.48% × 172,500 ÷ 50 = 1,500
- **Data:** Weight, limit total, patients
- **When:** After each load. It moves when patients change
- **Special cases:** Fewer than {10} patients this month: the target shows, without a status and without a review. Only a credit this month, so no patient: no target, "–". Nobody types a target
- **Today:** New
- **Screen:** Targets, Drill-down, Alerts
- **Saved in:** Daily target
- **Code:** engine.js: targets, targetOf, targetStatus

#### Plus or minus
- **Tells you:** How much this specialty or doctor is above (+) or below (−) its target, in SAR
- **Equation:** Counted charge − target today × patients
- **Example:** C: 85,000 − 1,500 × 50 = +10,000
- **Data:** Counted charge, target today, patients
- **When:** After each load
- **Special cases:** Calculate with the exact target, not with the rounded one. All of them together = the loss or the room of the account
- **Today:** New
- **Screen:** Targets, Drill-down
- **Saved in:** Daily target
- **Code:** engine.js: targets

#### Against its own normal
- **Tells you:** If the specialty or doctor really changed
- **Equation:** (Average of this month ÷ normal average − 1) × 100
- **Example:** C: 1,700 ÷ 1,600 = +6.3%
- **Data:** Average, normal average
- **When:** After each load
- **Special cases:** No normal average of its own, for example a new doctor: "–". It is a reason, not a status. "Usually above the specialty" shows when a doctor's normal average is more than {20%} above the one of the specialty
- **Today:** New
- **Screen:** Targets (click a name), Drill-down
- **Saved in:** Daily target
- **Code:** engine.js: targets

### Group: Patients and campaigns

#### Days visited
- **Tells you:** Which patients come often
- **Equation:** Number of different service dates of one patient in the month
- **Example:** 4, 9 and 9 January = 2 days
- **Data:** Patient ID, service date
- **When:** After each load
- **Special cases:** Two services on one day = 1 day. INP and ICU: one stay is one visit
- **Today:** Changed: calculated from the lines
- **Screen:** Patients
- **Saved in:** Not saved
- **Code:** engine.js: daysVisited

#### Against the reference
- **Tells you:** Which patients cost more than a fixed amount this month, so that somebody can look at them
- **Equation:** Counted charge of the patient − reference of {1,000}
- **Example:** 1,340 − 1,000 = +340. 720 − 1,000 = −280
- **Data:** Patient ID, counted charge
- **When:** After each load
- **Special cases:** The reference is not the Bupa limit, and it blocks nothing. Exactly 1,000 is not above
- **Today:** Not changed, but the amount is a setting now
- **Screen:** Patients
- **Saved in:** Not saved
- **Code:** engine.js: rows

#### Patients against normal
- **Tells you:** If fewer patients come than usual
- **Equation:** Unique patients until the last full day ÷ unique patients until the same day last month × 100
- **Example:** 765 now, 884 on the same day last month: 86.5%. A rule with "fewer than 90%" is true
- **Data:** Unique patients of this month and last month
- **When:** After the first load of a day
- **Special cases:** Last month was shorter: its last day. No data of last month: not known, and the rule is not true
- **Today:** New
- **Screen:** Scenario rules, and the reason of a task
- **Saved in:** Not saved
- **Code:** engine.js: sameDayLastMonth, patientsAgainstNormal

#### Usual charge of an invited patient
- **Tells you:** What a patient will cost who comes for the first time this month from today on
- **Equation:** From the last {3} full months: patients whose first visit of a month in this specialty was on this day of the month or later. Their counted charge in this specialty in that month ÷ these patients
- **Example:** Today is the 27th. 21 patients came first on day 27 or later. Together 20,160: usual charge 960
- **Data:** Lines of the last {3} full months, today's date
- **When:** After the first load of a day
- **Special cases:** Fewer than {10} such patients: the normal average of the specialty, OPD and ER together. Fewer than {10} patients in the whole history of the specialty: not known, no campaign advice
- **Today:** New
- **Screen:** Actions, in the reason of a task that brings more patients. It shows when the task waits for approval
- **Saved in:** Daily target
- **Code:** engine.js: usualCharge

### Group: Kept for later rules

The code can calculate these figures. No rule uses them now (Hussain, 28 Dec: they may come later as fixed rules).

#### Came more than once
- **Tells you:** How many patients could take another date for a non-urgent follow-up
- **Equation:** Number of patients with 2 days visited or more, in OPD and ER
- **Example:** 41 patients. The rule needs {10}
- **Data:** Days visited
- **When:** After each load
- **Special cases:** The physician decides. Nobody is refused
- **Today:** New
- **Screen:** None now
- **Saved in:** Not saved
- **Code:** engine.js: cameMoreThanOnce

#### Medication share
- **Tells you:** If medication takes a larger part of the charge
- **Equation:** Counted charge of medication ÷ counted charge × 100. The rise = share this month − share last month, in points
- **Example:** 19% now, 14% last month: a rise of 5 points
- **Data:** Service category, counted charge
- **When:** After each load
- **Special cases:** Medication that is not in the limit is left out of both. For last month, an approved code counts on every date
- **Today:** New
- **Screen:** None now
- **Saved in:** Monthly result
- **Code:** engine.js: medicationShare

#### Campaign advice
- **Tells you:** If a specialty should get more or fewer new patients
- **Equation:** Usual charge below {80%} of the Bupa limit: More. From {80%} up to 100%: no change. Above 100%: Fewer
- **Example:** Limit 1,150. Usual charge 662: More. 1,094: no change. 1,374: Fewer
- **Data:** Usual charge of an invited patient, limit, open to campaigns
- **When:** After each load
- **Special cases:** Closed to campaigns, or fewer than {10} patients this month: no change. More: the lowest usual charge first. Fewer: the highest first. At most {5}
- **Today:** New
- **Screen:** None now
- **Saved in:** Action
- **Code:** engine.js: campaignAdvice

#### Services above the specialty
- **Tells you:** If a doctor orders more services than colleagues
- **Equation:** (Services a patient of the doctor ÷ services a patient of the specialty − 1) × 100
- **Example:** 3.6 against 3.0 = 20% more.
- **Data:** Services a patient
- **When:** After each load
- **Special cases:** It starts a review, never a cap. A doctor in two specialties is compared with the one that has most of the patients
- **Today:** New
- **Screen:** Drill-down, and the reason of a doctor task
- **Saved in:** Not saved
- **Code:** engine.js: facts

#### Service share
- **Tells you:** If one service takes a large part of a specialty
- **Equation:** Counted charge of the service in the specialty ÷ counted charge of the specialty × 100
- **Example:** MRI 62,000 of 191,000 in Orthopedics = 32%.
- **Data:** Counted charge, service code, specialty
- **When:** After each load
- **Special cases:** Only services with {10} patients or more
- **Today:** New
- **Screen:** None now
- **Saved in:** Not saved
- **Code:** engine.js: facts

#### Months in a row
- **Tells you:** That a doctor had the same review again and again
- **Equation:** Number of months without a gap, counted back from this month, with a task "Review of requested services" for this doctor
- **Example:** November, December, January = 3. November and January = 1
- **Data:** Earlier actions
- **When:** After each load
- **Special cases:** No task yet this month: counted back from last month
- **Today:** New
- **Screen:** None now
- **Saved in:** Not saved
- **Code:** engine.js: monthsInARow

### Group: Actions and alerts

#### Result of an action
- **Tells you:** If the action helped
- **Equation:** Expected average at month end on the day of sending, compared with {7} days after Done. Lower = Improved. Equal or higher = No improvement
- **Example:** 1,362 when it was sent, 1,331 after: Improved
- **Data:** Average of the doctor, the specialty or the account, whichever the action should change
- **When:** On the day of sending, and {7} days after Done
- **Special cases:** Expected average = (charge now + charge a day × days left) ÷ expected patients, with the worse pace. After the month end: the final average
- **Today:** New
- **Screen:** Actions
- **Saved in:** Action
- **Code:** engine.js: expectedAverage, resultOf

#### New patients a day of a task
- **Tells you:** If a campaign brought patients
- **Equation:** (Patients of the specialty now − {7} days ago) ÷ {7}, before and after
- **Example:** Dermatology 3.1 → 4.6 a day
- **Data:** Patients of the specialty, full days
- **When:** On the day of sending, and {7} days after Done
- **Special cases:** Only for campaign tasks. Information only: the account average decides the result
- **Today:** New
- **Screen:** Actions
- **Saved in:** Action specialty
- **Code:** engine.js: pace

#### Alert
- **Tells you:** That a status got worse
- **Equation:** The status of the account, now or expected, is worse than in every alert of this kind this month. A specialty or doctor: a rule found it, and it had no such alert this month, also not from another rule
- **Example:** Warning on day 12, Over limit on day 20: 2 alerts. Back to Warning on day 23: no new alert
- **Data:** Status, expected status, target today, scenario rules with an alert line, alerts of this month
- **When:** After each load
- **Special cases:** Each level once a month. OPD and ER, INP and ICU have their own rules and their own alerts. INP and ICU: the account only. A specialty or doctor needs {10} patients or more. The message shows amounts, but no patient IDs and no doctor names
- **Today:** Changed: a scenario rule raises the alert. Before, it was a subscription
- **Screen:** Alerts
- **Saved in:** Alert, with the figure and the reason of that day
- **Code:** rules.js: alertsToRaise

## 3. The target, step by step

Example C: limit total = 150 patients × 1,150 = 172,500.

| | First | Second | Third | Together |
|---|---|---|---|---|
| Patients so far | 50 | 20 | 80 | 150 |
| Normal average, last 3 months | 1,600 | 2,000 | 800 | |
| Normal charge | 80,000 | 40,000 | 64,000 | 184,000 |
| Weight | 43.48% | 21.74% | 34.78% | 100% |
| Target today, for all patients | 75,000 | 37,500 | 60,000 | 172,500 |
| **Target today, for one patient** | **1,500** | **1,875** | **750** | |

The doctors of the first specialty share its 75,000 in the same way. 20 patients at a normal 1,900 and 30 at 1,400 give 1,781.25 and 1,312.50.

**When does the target move?** After every load, because patients change. 10 more patients in the second one give 1,443.14, 1,803.92 and 721.57. That is still 1,150 together. The normal average moves only with a new month, or when an old charge or code is corrected.

**A patient with two specialties** counts in both rows, but once in the 150. So the patients of the rows can be more than 150. The amounts still add up to the limit total.

**More cases to test**

| Case | Expected |
|---|---|
| 720, 150, 70 and 60 patients, normal 1,600, 1,400, 1,200 and 900 | 1,226.67, 1,073.33, 920.00 and 690.00 |
| The same, the first normal average rises to 1,700 | 1,243.64, 1,024.17, 877.86 and 658.40 |
| OPD 800 patients at 1,200, ER 300 at 900, 1,000 unique patients | OPD 1,121.95, ER 841.46, together 1,150,000 |
| One charge of 100 on 5 January and a credit of 40 on 8 January | 1 patient, 60, 1 day visited, 1 service |

## 4. The test set

`code/test-lines.csv` has invented lines: 3 months of history and one January. The first column says in which load a line comes. `code/test-expected.csv` has the result of each measure after load 1 and load 2. `node code/test.js` checks both, and all cases before, on and after a limit.

It has one line for each difficult case: a patient in OPD and ER, two specialties, Bupa and Bupa Aramco, a cancelled line, a patient with only cancelled lines, a line that is not billed, a credit, two equal services on one day, two late charges, chemotherapy, medication at 500.00 and 500.01, a new doctor, a doctor in OPD and ER, no diagnosis, ICU and ward on one day, a room line with 2 nights, a stay over the month end, a one-day case, a package, an unknown department and an unknown contractor.

The set is small. So January has no status: it has fewer than {50} patients, and its rows have fewer than {10}. The history has more, so there the level of {10} patients is tested. The forecast has its own cases.
