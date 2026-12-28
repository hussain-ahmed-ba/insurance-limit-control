# Columns: what each figure reads, and what is saved

Insurance Limit Control. 28 Dec 2026. Status: **DRAFT, not approved.** For Akmal. All example figures are invented. Made by a script from the column list, the cards and the data model.

**In short**

1. The raw rows of Dotcare are saved in one new table, **Service Line**.
2. The page reads these rows and calculates every figure. **No calculated figure is saved.**
3. The tables of today are not touched. The new version has its own tables, so we can go back.

## 1. The new tables

```mermaid
erDiagram
  LOAD_RUN ||--o{ SERVICE_LINE : "brings"
  ACCOUNT ||--o{ LIMIT_RULE : "has"
  BUSINESS_UNIT ||--o{ LIMIT_RULE : "has"
  ACCOUNT ||--o{ SERVICE_LINE : "pays"
  BUSINESS_UNIT ||--o{ SERVICE_LINE : "is the hospital of"
  SPECIALTY ||--o{ SERVICE_LINE : "gets"
  ACCOUNT ||--o{ EXCLUSION_CODE : "has"
  EXCLUSION_CODE }o--o{ SERVICE_LINE : "takes out, by code"
  ACCOUNT ||--o{ SCENARIO_RULE : "has"
  BUSINESS_UNIT ||--o{ SCENARIO_RULE : "has"
  SCENARIO_RULE ||--|{ RULE_ACTION : "has THEN lines"
  ACTION_TYPE |o--o{ RULE_ACTION : "what"
  TEAM |o--o{ RULE_ACTION : "who"
  RULE_ACTION |o--o{ ACTION : "makes"
  ACTION_TYPE ||--o{ ACTION : "is the type of"
  TEAM ||--o{ ACTION : "does"
  SCENARIO_RULE ||--o{ ALERT : "raises"
  ACTION ||--o{ ACTION_SPECIALTY : "lists"
  SPECIALTY ||--o{ ACTION_SPECIALTY : "is in"
  LOAD_RUN {
    text load_id PK
    text state
    integer lines_expected
    integer lines_saved
  }
  SERVICE_LINE {
    text line_key PK
    text load_id FK
    text visit_id
    text patient_id
    datetime service_at
    text contractor FK
    integer hospital FK
    text visit_class
    text room_class
    text specialty FK
    text visit_doctor
    text admitted_doctor
    text service_code
    text category
    decimal quantity
    decimal unit_price
    decimal company_share
    text package_id
  }
  ACCOUNT {
    text account_id PK
    text account_name
    text dotcare_account_code
  }
  BUSINESS_UNIT {
    text business_unit_code PK
    text business_unit_name
  }
  SPECIALTY {
    text specialty PK
    yesno campaign_open
  }
  LIMIT_RULE {
    text rule_id PK
    text account FK
    text business_unit FK
    text limit_group
    decimal limit_amount
    integer warning_from
    integer over_from
    integer tolerance_from
    date valid_from
    date valid_to
  }
  EXCLUSION_CODE {
    text insurer PK
    text service_code PK
    text service_name
    text category
    yesno excluded_opd
    yesno excluded_er
    yesno excluded_inp
    yesno excluded_icu
  }
  SCENARIO_RULE {
    text rule_id PK
    text name
    text account_status
    text look_at
    decimal above_target_pct
    integer average_from
    decimal patients_below_pct
    yesno on
  }
  RULE_ACTION {
    text rule_action_id PK
    text rule_id FK
    text kind
    text action_type FK
    text team FK
    text sending
  }
  ACTION_TYPE {
    text action_name PK
    yesno approval_fixed
  }
  TEAM {
    text team_name PK
    text address
  }
  ACTION {
    text action_id PK
    text rule_id FK
    text action_type FK
    text team FK
    text item
    text state
    decimal average_before
  }
  ACTION_SPECIALTY {
    text action_specialty_id PK
    text action_id FK
    text specialty FK
  }
  ALERT {
    text alert_id PK
    text rule_id FK
    text item
    text event
    decimal figure_pct
  }
```

Not in the drawing, because no link points to them: System setting, Map source values, Activity log.

### Which table comes from where

The tables of today are **never changed**. They stay, so that we can go back. The new version has its own 17 tables. Names PROPOSED: the technical name with `_v2`, for example `limit_rule_v2`.

| Table of today | In the new version |
|---|---|
| Account, Business unit, Activity log, Map source values | Own copy, the same fields |
| Limit rule, Specialty, Action type, Action, Alert, System settings | Own copy, with changed or added fields (parts 3 and 4) |
| Visit, Charge, Night stay, Doctor, Diagnosis | Left behind. **Service Line** holds all of it, PROPOSED: Dotcare sends one row with everything, and the calculation needs one row |
| Daily result | Left behind. The page calculates it |
| Alert subscription | Left behind. A scenario rule with an alert replaces it |
| – | **New:** Load run, Service Line, Exclusion code, Scenario rule, Rule action, Team, Action specialty |

**Copy once, on the day of the change:** Account, Business unit, Limit rule, Specialty, Action type, System settings, and the open actions. After that nobody writes in the old tables, and their daily load stops.

**Going back:** open the app of today and start its load again. Until that load has run, its figures are from the day it stopped. What was entered in the new version does not go back.

## 2. The raw table: from Dotcare to Service Line

Save each row as it comes. Do not calculate anything here. The code is `code/columns.js`: `fromApi` saves a row, `toLine` gives it to the calculation.

| Our column | Dotcare column | Used for | Sure? |
| --- | --- | --- | --- |
| `line_key` | – | The key: load ID + line ID | The app writes it |
| `load_id`, `loaded_on` | – | Which load brought the row | The app writes it |
| `line_id` | `ID` | One charge counts once | Yes |
| `visit_id` | `VisitID` | Visits a patient, package stays | Yes |
| `patient_id` | `PatientCode` | Unique patients, nights | Yes |
| `visit_date` | `VisitDate` | Check: a service is never before its visit | Yes |
| `service_at` | `ServiceDate` | Decides the day and the month. The time decides the last room of a day | Yes |
| `discharge_date` | `PhysicianDischargeDate` | Check: no room night after the discharge | Yes |
| `contractor` | `ContractorEnName` | Finds the account and the insurer | Yes |
| `client_name` | `ContractorClientEnName` | Saved only. No figure uses it | Yes |
| `hospital` | `EntityID` | Finds the business unit | **To confirm** |
| `visit_class` | `VisitClassification` | OPD, ER or inpatient, as a text | **To confirm** |
| `room_class` | `RoomClassEnName` | ICU or INP | **To confirm** |
| `specialty` | `Mainevisit` | Main Visit Specialty. The specialty of every service of the visit | Yes |
| `service_specialty` | `SpecialtyEnName` | Saved only. The figures use Main Visit Specialty | Yes |
| `visit_doctor` | `VisitDoctorName` | The doctor of a charge in OPD and ER | Yes |
| `admitted_doctor` | `AdmittedDoctorEnName` | The doctor of a charge in INP and ICU | Yes |
| `service_id` | `ServiceID` | Saved only. The number of the service in Dotcare | Yes |
| `service_code` | `ProductCode` | Exclusion codes, service rows | Yes |
| `service_name` | `ServiceEnName` | Name on the screen | Yes |
| `insurer_code` | `ProductContractorCode` | Saved only. Needed if the exclusion list has the codes of the insurer | Yes |
| `insurer_service_name` | `ProductContractorEnName` | Saved only. Name of the service at the insurer | Yes |
| `category` | `ProductClassification` | Charge by type, medication, room nights | **To confirm** |
| `quantity` | `Quantity` | Nights of a room line, quantity of a service | Yes |
| `unit_price` | `UnitPrice` | Medication price rule in INP and ICU. One unit | Yes |
| `company_share` | `CompanyShare` | The amount that counts. The whole line | Yes |
| `package_id` | `ServicePackageID` | Package stays, only in INP and ICU | Yes |
| `diagnosis` | `AllDiagnoses` | Rows by diagnosis. One text, without a code | Yes |

**Never save:** patient name, identity number, insurance card, policy number, name of the person who booked. No figure uses them.

**Found when the page reads the row, not saved**

| Figure | How |
|---|---|
| Department | `visit_class` is a text: OPD, ER or inpatient. The exact texts are **to confirm**. Inpatient: `room_class` says ICU or INP. All of these pairs are rows of Map source values. A value that is not there waits, and its rows do not count |
| Limit group | OPD and ER together, INP, ICU |
| Day, month | The date in `service_at`. Never `visit_date`: a visit can start in one month and have services in the next |
| Doctor | OPD and ER: `visit_doctor`. INP and ICU: `admitted_doctor` |
| Package | `package_id`, only for INP and ICU |
| Not in the limit | The insurer and `service_code` are in Exclusion code, and the column of the department says Yes. The same check for the past months |
| Room night | Only a row whose `category` is a room night. `room_class` is on **every** inpatient row, also on a lab test. If you forget this, 10 ampoules are 10 nights |

## 3. Which rows count

Every row that Dotcare sends is done and billed. There is no check of it.

Every formula in part 5 uses only these rows:

```text
load_id      = the newest load with the state Complete, for each month
service_at   = in the month, until today
contractor   = Bupa, through Map source values
hospital     = AHJ, through Map source values
visit_class  = the limit group (and room_class for INP and ICU)
specialty    = known, through Map source values
not cancelled       (question 1 in part 7)
```

A row with a minus is a credit. It lowers the charge, but it is no patient, no visit, no service and no night.

## 4. The target, step by step

Example, invented: one department, three specialties, 150 patients, limit 1,150. The first specialty is Orthopedics.

| Step | Formula with columns | Orthopedics |
|---|---|---|
| 1. Normal average | `SUM(company_share)` ÷ `COUNT DISTINCT(patient_id + month)`, last 3 full months | 480,000 ÷ 300 = 1,600 |
| 2. Normal charge | `COUNT DISTINCT(patient_id)` this month × step 1 | 50 × 1,600 = 80,000 |
| 3. Weight | step 2 ÷ SUM of step 2 of all specialties | 80,000 ÷ 184,000 = 43.48% |
| 4. Allowed | all patients × `Limit rule.limit_amount` × step 3 | 172,500 × 43.48% = 75,000 |
| 5. Target | step 4 ÷ `COUNT DISTINCT(patient_id)` this month | 75,000 ÷ 50 = **1,500** |
| 6. Above the target | `SUM(company_share)` this month − step 4 | 85,000 − 75,000 = 10,000 |

- **A patient counts once in each month.** One patient in October, November and December is 3. The limit is for one patient in one month, so both sides mean the same.
- **Never use the charge of this month in steps 1 to 5.** Otherwise nobody would stand out.
- **In the app there are three levels:** the limit total is split between OPD and ER, then between the specialties of each, then between their doctors. The formula is the same.
- **Fewer than {10} patients in the 3 months:** use the normal average of the level above.

**Monthly trend.** The same average for each month, beside the normal average. Example: October 1,550, November 1,600, December 1,650, now 1,700, normal 1,600. This month is not finished.

## 5. Every figure, with its columns

A name in a formula that starts with a capital letter, for example Counted charge, is another figure of this list. Another table is named in front: `Limit rule.limit_amount`.

### Load

| Figure | Formula with columns | Function in the code |
| --- | --- | --- |
| **Check of a load** | (old COUNT DISTINCT(patient_id) − new COUNT DISTINCT(patient_id)) ÷ old COUNT DISTINCT(patient_id) × 100. The same with SUM(company_share) | engine.js: applyLoad |

### Month to date

| Figure | Formula with columns | Function in the code |
| --- | --- | --- |
| **Eligible charge** | SUM(company_share) | engine.js: prepare, totals |
| **Not in limit** | SUM(company_share) WHERE contractor = Exclusion code.insurer AND service_code = Exclusion code.service_code AND the column of the department (excluded_opd, excluded_er, excluded_inp or excluded_icu) = Yes. For INP and ICU also WHERE category = "Medication" AND unit_price > medication_price | engine.js: exclusionReason, totals |
| **Counted charge** | SUM(company_share) − SUM(company_share of the lines not in the limit) | engine.js: totals |
| **Unique patients** | COUNT DISTINCT(patient_id) | engine.js: totals |
| **Nights** | COUNT DISTINCT(patient_id + date of service_at) WHERE category = the category of a room night. quantity 3 = 3 dates. The category: IT answers | engine.js: prepare, nightsByPatient |
| **Average** | Counted charge ÷ COUNT DISTINCT(patient_id). INP and ICU: ÷ Nights | engine.js: summary |
| **Limit total** | COUNT DISTINCT(patient_id) × Limit rule.limit_amount. INP and ICU: Nights × limit_amount | engine.js: limitRule, summary |
| **Used %** | Counted charge ÷ Limit total × 100 | engine.js: summary |
| **Room left** | Limit total − Counted charge | engine.js: summary |
| **Loss to date** | MAX(0, Counted charge − Limit total) | engine.js: summary |
| **Status** | Used % against warning_from, over_from and tolerance_from. COUNT < min_count: "Not enough data" | engine.js: status |

### Day by day

| Figure | Formula with columns | Function in the code |
| --- | --- | --- |
| **Day by day** | GROUP BY date of service_at: SUM(company_share), COUNT DISTINCT(patient_id) | engine.js: dayByDay |
| **Busy day** | COUNT DISTINCT(patient_id) of the date ÷ average of the pace_days dates before × 100 > busy_day_above | engine.js: dayByDay |

### Until month end

| Figure | Formula with columns | Function in the code |
| --- | --- | --- |
| **New patients a day** | (COUNT DISTINCT(patient_id) until the last full day − the same until pace_days earlier) ÷ pace_days. Since day 1: ÷ number of days | engine.js: pace |
| **Charge a day** | (Counted charge until the last full day − the same until pace_days earlier) ÷ pace_days. Since day 1: ÷ number of days | engine.js: pace |
| **Expected patients** | COUNT DISTINCT(patient_id) + ROUND(New patients a day × days left) | engine.js: project |
| **Expected charge** | Counted charge + Charge a day × days left | engine.js: project |
| **Expected used %** | Expected charge ÷ (Expected patients × limit_amount) × 100 | engine.js: project, forecast |
| **At risk** | MAX(Used %, Expected used %) ≥ warning_from AND COUNT ≥ min_count | engine.js: atRisk |
| **Allowed a day** | (limit_amount × Expected patients − Counted charge) ÷ days left | engine.js: project |
| **Highest average per new patient** | (limit_amount × Expected patients − Counted charge) ÷ (Expected patients − COUNT DISTINCT(patient_id)) | engine.js: project |
| **Smallest loss** | MAX(0, Counted charge − limit_amount × Expected patients) | engine.js: project |
| **Met or missed** | SUM(company_share) of the last full day ≤ Allowed a day, calculated from the lines until the day before | engine.js: metOrMissed |
| **New patients needed** | ROUND UP(Loss ÷ (limit_amount − Usual charge of an invited patient)) | engine.js: patientsNeeded. rules.js: patientsText |

### What is behind the figure

| Figure | Formula with columns | Function in the code |
| --- | --- | --- |
| **Charge by specialty** | GROUP BY specialty (or visit_doctor, or service_code): SUM(company_share), COUNT DISTINCT(patient_id). Share = own SUM ÷ total SUM × 100 | engine.js: rows |
| **Against the Bupa limit** | Counted charge − COUNT DISTINCT(patient_id) × limit_amount | engine.js: rows |
| **What drives the gap** | Plus or minus of each specialty, largest first, the first top_number. Only COUNT DISTINCT(patient_id) ≥ min_patients_row | engine.js: drivers |
| **Charge by type** | GROUP BY category: SUM(company_share). Lines not in the limit: GROUP BY Exclusion code.category | engine.js: byType |
| **Services and visits a patient** | COUNT(line_id) ÷ COUNT DISTINCT(patient_id). Visits: COUNT DISTINCT(visit_id) ÷ COUNT DISTINCT(patient_id) | engine.js: rows |
| **By diagnosis or by service** | GROUP BY diagnosis, or BY service_code: SUM(company_share), COUNT DISTINCT(patient_id), SUM(quantity) | engine.js: rows |
| **Packages and one-day cases** | COUNT DISTINCT(visit_id), SUM(company_share) WHERE package_id is filled, only INP and ICU. One-day cases: no column known yet, IT answers | engine.js: groupOf, outsideRate |

### Target today

| Figure | Formula with columns | Function in the code |
| --- | --- | --- |
| **Normal average** | SUM(company_share) of the last history_months full months ÷ COUNT DISTINCT(patient_id + month of service_at). GROUP BY visit_class, specialty, visit_doctor | engine.js: monthlyResult, history, targets |
| **Normal charge** | COUNT DISTINCT(patient_id) of this month × Normal average | engine.js: split |
| **Weight** | Normal charge ÷ SUM(Normal charge) of all with the same level above | engine.js: split |
| **Target today** | Weight × amount of the level above ÷ COUNT DISTINCT(patient_id). The first amount = COUNT DISTINCT(patient_id) of OPD and ER × limit_amount | engine.js: targets, targetOf, targetStatus |
| **Plus or minus** | Counted charge − Target today × COUNT DISTINCT(patient_id) | engine.js: targets |
| **Against its own normal** | (Average ÷ Normal average − 1) × 100 | engine.js: targets |
| **Monthly trend** | GROUP BY month of service_at: Counted charge ÷ COUNT DISTINCT(patient_id), WHERE specialty (or doctor) = the name | engine.js: trend |

### Patients and campaigns

| Figure | Formula with columns | Function in the code |
| --- | --- | --- |
| **Days visited** | GROUP BY patient_id: COUNT DISTINCT(date of service_at) | engine.js: daysVisited |
| **Against the reference** | GROUP BY patient_id: Counted charge − patient_reference | engine.js: rows |
| **Patients against normal** | COUNT DISTINCT(patient_id) from day 1 to the last full day ÷ the same days of last month × 100 | engine.js: sameDayLastMonth, patientsAgainstNormal |
| **Usual charge of an invited patient** | GROUP BY patient_id + month + specialty, WHERE day of MIN(service_at) ≥ day of today: Counted charge ÷ number of groups | engine.js: usualCharge |

### Kept for later rules

| Figure | Formula with columns | Function in the code |
| --- | --- | --- |
| **Came more than once** | COUNT(patient_id) WHERE Days visited ≥ 2 | engine.js: cameMoreThanOnce |
| **Medication share** | SUM(company_share) WHERE category = "Medication" ÷ Counted charge × 100 | engine.js: medicationShare |
| **Campaign advice** | Usual charge ÷ limit_amount × 100: below campaigns_more_below = More, above 100 = Fewer | engine.js: campaignAdvice |
| **Services above the specialty** | (COUNT(line_id) ÷ COUNT DISTINCT(patient_id) of the doctor ÷ the same of the specialty − 1) × 100 | engine.js: facts |
| **Service share** | Counted charge of the service_code ÷ Counted charge of the specialty × 100 | engine.js: facts |
| **Months in a row** | COUNT of months without a gap in created_on, counted back from this month | engine.js: monthsInARow |

### Actions and alerts

| Figure | Formula with columns | Function in the code |
| --- | --- | --- |
| **Result of an action** | Expected charge ÷ Expected patients, compared with Action.average_before | engine.js: expectedAverage, resultOf |
| **New patients a day of a task** | New patients a day WHERE specialty = Action specialty.specialty | engine.js: pace |
| **Alert** | The rule is true AND there is no row in Alert with the same item and event this month, or its status was lower | rules.js: alertsToRaise |

## 6. Each screen: what it reads and saves

### Limit status

| Figure on the screen | Reads these columns | Saves |
| --- | --- | --- |
| Eligible charge | company_share | Nothing |
| Not in limit | company_share, contractor, service_code, visit_class, room_class, category, unit_price; Exclusion code.insurer, service_code, excluded_opd, excluded_er, excluded_inp, excluded_icu; setting medication_price | Nothing |
| Counted charge | company_share, and the columns of "Not in limit" | Nothing |
| Unique patients | patient_id | Nothing |
| Nights | patient_id, service_at, category, quantity, room_class | Nothing |
| Average | company_share, patient_id. INP and ICU: the columns of "Nights" | Nothing |
| Limit total | patient_id; Limit rule.limit_amount | Nothing |
| Used % | company_share, patient_id; Limit rule.limit_amount | Nothing |
| Room left | company_share, patient_id; Limit rule.limit_amount | Nothing |
| Loss to date | company_share, patient_id; Limit rule.limit_amount | Nothing |
| Status | company_share, patient_id; Limit rule.warning_from, over_from, tolerance_from, min_count | Nothing |
| Day by day | service_at, company_share, patient_id | Nothing |
| Busy day | service_at, patient_id; Limit rule.busy_day_above; setting pace_days | Nothing |
| New patients a day | service_at, patient_id; setting pace_days | Nothing |
| Charge a day | service_at, company_share; setting pace_days | Nothing |
| Expected patients | service_at, patient_id | Nothing |
| Expected charge | service_at, company_share | Nothing |
| Expected used % | service_at, company_share, patient_id; Limit rule.limit_amount | Nothing |
| Allowed a day | service_at, company_share, patient_id; Limit rule.limit_amount | Nothing |
| Highest average per new patient | service_at, company_share, patient_id; Limit rule.limit_amount | Nothing |
| Smallest loss | service_at, company_share, patient_id; Limit rule.limit_amount | Nothing |
| Met or missed | service_at, company_share, patient_id; Limit rule.limit_amount | Nothing |
| Charge by specialty | company_share, patient_id, specialty, visit_doctor (INP and ICU: admitted_doctor), service_code | Nothing |
| What drives the gap | company_share, patient_id, specialty, visit_class, service_at; Limit rule.limit_amount; settings top_number, min_patients_row | Nothing |
| Charge by type | company_share, category, and the columns of "Not in limit" | Nothing |
| Packages and one-day cases | visit_id, company_share, package_id | Nothing |
| Monthly trend | company_share, patient_id, service_at, specialty, visit_doctor, visit_class | Nothing |

### Drill-down

| Figure on the screen | Reads these columns | Saves |
| --- | --- | --- |
| Not in limit | company_share, contractor, service_code, visit_class, room_class, category, unit_price; Exclusion code.insurer, service_code, excluded_opd, excluded_er, excluded_inp, excluded_icu; setting medication_price | Nothing |
| Counted charge | company_share, and the columns of "Not in limit" | Nothing |
| Unique patients | patient_id | Nothing |
| Average | company_share, patient_id. INP and ICU: the columns of "Nights" | Nothing |
| Charge by specialty | company_share, patient_id, specialty, visit_doctor (INP and ICU: admitted_doctor), service_code | Nothing |
| Against the Bupa limit | company_share, patient_id, specialty, visit_doctor; Limit rule.limit_amount | Nothing |
| Services and visits a patient | line_id, visit_id, patient_id, specialty, visit_doctor | Nothing |
| By diagnosis or by service | company_share, patient_id, quantity, diagnosis, service_code, service_name | Nothing |
| Normal average | company_share, patient_id, service_at, visit_class, specialty, visit_doctor; setting history_months, min_patients_history | Nothing |
| Target today | the columns of "Weight"; Limit rule.limit_amount | Nothing |
| Plus or minus | company_share, and the columns of "Target today" | Nothing |
| Against its own normal | company_share, patient_id, and the columns of "Normal average" | Nothing |
| Services above the specialty | line_id, patient_id, visit_doctor, specialty | Nothing |

### Targets

| Figure on the screen | Reads these columns | Saves |
| --- | --- | --- |
| Normal average | company_share, patient_id, service_at, visit_class, specialty, visit_doctor; setting history_months, min_patients_history | Nothing |
| Normal charge | patient_id, and the columns of "Normal average" | Nothing |
| Weight | the columns of "Normal charge" | Nothing |
| Target today | the columns of "Weight"; Limit rule.limit_amount | Nothing |
| Plus or minus | company_share, and the columns of "Target today" | Nothing |
| Against its own normal | company_share, patient_id, and the columns of "Normal average" | Nothing |
| Monthly trend | company_share, patient_id, service_at, specialty, visit_doctor, visit_class | Nothing |

### Patients

| Figure on the screen | Reads these columns | Saves |
| --- | --- | --- |
| Counted charge | company_share, and the columns of "Not in limit" | Nothing |
| Days visited | patient_id, service_at | Nothing |
| Against the reference | patient_id, company_share; setting patient_reference | Nothing |

### Actions

| Figure on the screen | Reads these columns | Saves |
| --- | --- | --- |
| New patients needed | company_share, patient_id, specialty, service_at; Limit rule.limit_amount | Action, in the reason |
| Usual charge of an invited patient | patient_id, service_at, specialty, company_share; settings history_months, min_patients_history | Nothing |
| Result of an action | service_at, company_share, patient_id, specialty, visit_doctor; Action.measured_by, measured_item, average_before | Action |
| New patients a day of a task | patient_id, specialty, service_at; Action specialty.specialty | Action specialty |

### Alerts

| Figure on the screen | Reads these columns | Saves |
| --- | --- | --- |
| Used % | company_share, patient_id; Limit rule.limit_amount | Nothing |
| Status | company_share, patient_id; Limit rule.warning_from, over_from, tolerance_from, min_count | Nothing |
| Expected used % | service_at, company_share, patient_id; Limit rule.limit_amount | Nothing |
| Target today | the columns of "Weight"; Limit rule.limit_amount | Nothing |
| Alert | the columns of "Status", "Expected used %" and "Target today"; Scenario rule.account_status, look_at, above_target_pct, average_from, patients_below_pct; Alert.event, status, item, alert_on | Alert, with the figure and the reason of that day |

### Scenario rules

| Figure on the screen | Reads these columns | Saves |
| --- | --- | --- |
| Patients against normal | patient_id, service_at | Nothing |

### System settings

| Figure on the screen | Reads these columns | Saves |
| --- | --- | --- |
| Check of a load | patient_id, company_share, service_at, load_id; Load run.lines_expected | Load run |

**What the app saves**

| When | Table |
|---|---|
| A load | Load run, Service Line |
| A user changes a limit, a rule, a code or a setting | Limit rule, Scenario rule, Rule action, Exclusion code, Action type, Team, System setting, Map source values, Specialty |
| The background run | Alert, Action, Action specialty |
| A user answers or approves a task | Action |
| Always | Activity log |

An Alert and an Action keep the figure of the day they were made. Without it nobody could see if a task helped.

## 7. What IT must still confirm

The columns come from **two** example rows, both inpatient. Every column of part 3.2 without "To confirm" was seen there with a value that fits its name.

| # | Question | Why | Until then |
|---|---|---|---|
| 1 | How does a cancelled or refunded line look? | It must not count | A minus lowers the charge. A line that disappears is gone after the next load |
| 2 | Which category does a room night have? One row for each night, or one row with a quantity? | Nights of INP and ICU | No nights, so INP and ICU show "Not enough data" |
| 3 | All values of Room class. Is it the room at the time of the service, or the last room of the visit? | ICU or INP | An unknown room waits in "Map source values" |
| 4 | Which column says examination, follow-up or one-day case? | Filter, and one-day cases have no limit | No filter. One-day cases count in INP |
| 5 | Is there a main diagnosis with its code? | Rows by diagnosis | The whole text is one diagnosis |
| 6 | Visit Classification: an export of 28 Dec has the texts Outpatient, ER and Inpatient. Are there others? Which hospital number is AHJ? Which contractor name does Bupa Aramco have? | Department, hospital and account | "Map source values" |
| 7 | Can one load send two whole months, and say how many rows it sent? How many rows are that? | A load replaces two months | – |
| 8 | Are the codes of the exclusion list the codes of the hospital (ProductCode) or of the insurer (ProductContractorCode)? | With the wrong one nothing is taken out, and there is no error | ProductCode. An export of 28 Dec has lines that match it. The claims team confirms |

## 8. What to know before you build

- **Past days can change.** A corrected row or a new exclusion code changes the days before too.
- **Who may read:** everybody who opens Limit status needs the right to read Service Line. It has patient IDs with diagnoses. CRM and the Contact Center get no right to it.
- **Speed:** each opening reads about 4 months of rows, in parts of 5,000. Try a full month first, and ask only for the columns that the screen needs.
- **Rules:** the background run uses the same files, so alerts and tasks also come when nobody opens the app.
