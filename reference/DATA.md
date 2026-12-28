# Data

Insurance Limit Control. 28 Dec 2026. Status: **DRAFT, not approved.** For Akmal and Hussain.

**Verdict:** the new version has its own 17 tables. The tables of today stay as they are, so that we can go back. The raw rows of Dotcare are in one table, Service Line. No calculated figure is saved. Before real data, IT must answer the open columns (part 5). From which Dotcare column each figure is made: COLUMNS.md.

**Labels.** All tables and fields here are PROPOSED, except where a rule in BUSINESS-RULES.md says DECIDED. Technical names are suggestions.

## 1. Drawing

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

## 2. Data flow

```text
Dotcare API → Load run → Service Line      (raw rows as they come, this month and last month)
            → the page reads the rows      (only of the newest complete load)
            → columns.js: our names, OPD / ER / INP / ICU, room nights
            → engine.js: calculates every figure, target and trend. NOTHING of it is saved
            → screens
Background run, 3 times a day, the same files → rules.js → Alert, Action → messages
```

**One rule for Akmal:** one place calculates. Every screen, alert and message uses the result of `engine.js`, never an own sum. Unique patients are always counted again for each level. They are never added up, because one patient can visit two doctors. The steps are in CALCULATION-FLOW.md, the cards in MEASURES.md, the columns in COLUMNS.md.

**A load replaces, it never adds.** Each load brings the whole current month and the whole last month under its own load ID. The page reads for each month only the lines of the newest **Complete** load. The older copy of the same month is removed after that. So a load that stops in the middle changes nothing, a line that disappears in Dotcare is gone here too, and no month is ever deleted.

**Past days can change.** Nothing calculated is saved. If Dotcare corrects an old line, that day shows the new figure. Alerts and Actions keep the figure of the day they were made.

## 3. Tables for the data

"From" says where the value comes from: **D** = Dotcare, **A** = the app writes or calculates it, **U** = a user enters it. "PK" = the key of the table. "→" = link to another table.

### 3.1 Load run
Proof of each load (RULE-47, RULE-48).

| No. | Field name | Technical name | Type | Required | Key or link | Example | From |
|---|---|---|---|---|---|---|---|
| 1 | Load ID | load_id | Text 20 | Yes | PK | LD-0084 | A |
| 2 | Flow | flow | Choice: History, Today, New month | Yes | | Today | A |
| 3 | Planned time | planned_at | Date and time | Yes | | 27 Jan 2027 12:00 | A |
| 4 | Started | started_at | Date and time | No | | 27 Jan 2027 12:00 | A |
| 5 | Finished | finished_at | Date and time | No | | 27 Jan 2027 12:06 | A |
| 6 | State | state | Choice: Waiting, Running, Complete, On hold, Failed | Yes | | Complete | A |
| 7 | Months in the load | months | Text 40 | Yes | The two whole months that it replaces | 2026-12, 2027-01 | A |
| 8 | Lines that Dotcare sent | lines_expected | Whole number | Yes | From Dotcare | 9,412 | D |
| 9 | Lines that were saved | lines_saved | Whole number | Yes | Must be equal to 8 | 9,412 | A |
| 9a | Lines of this month, lines of last month | lines_this_month, lines_last_month | Whole number | Yes | The app counts them. The page compares each month with them. The history load has one count for each of its months | 4,210 | A |
| 10 | Patients and charge of the month | load_patients, load_charge | Number | Yes | To compare with the next load | 852 | A |
| 11 | Try number | try_no | Whole number | Yes | | 1 | A |
| 12 | Reason | reason | Text 200 | Yes, for On hold and Failed | | Patients fell 28% | A |
| 13 | Accepted by, note | accepted_by, accept_note | Text | Only after On hold | | Admin A | U |

### 3.2 Service Line
The raw rows of Dotcare. One row is one charge of one service. The largest table, and the only source of every figure. The column "Key or link" starts with the name of the Dotcare column. The code that reads them is `code/columns.js`.

| No. | Field name | Technical name | Type | Required | Key or link | Example | From |
|---|---|---|---|---|---|---|---|
| 1 | Line key | line_key | Text 60 | Yes | PK = load ID + line ID. So a load that stops in the middle changes no old line | LD-0084-100001 | A |
| 2 | Load | load_id | Text 20 | Yes | → Load run | LD-0084 | A |
| 3 | Loaded on | loaded_on | Date and time | Yes |  | 27 Jan 2027 12:03 | A |
| 4 | Line ID | line_id | Text 30 | Yes | `ID`. One charge counts once | 100001 | D |
| 5 | Visit ID | visit_id | Text 30 | Yes | `VisitID`. Visits a patient, package stays | DEMO-V0012 | D |
| 6 | Patient ID | patient_id | Text 30 | Yes | `PatientCode`. Unique patients, nights | DEMO-P0007 | D |
| 7 | Visit date | visit_date | Date and time | Yes | `VisitDate`. Check: a service is never before its visit | 12 Jan 2027 09:00 | D |
| 8 | Service date | service_at | Date and time | Yes | `ServiceDate`. Decides the day and the month. The time decides the last room of a day | 12 Jan 2027 09:40 | D |
| 9 | Discharge date | discharge_date | Date and time | No | `PhysicianDischargeDate`. Check: no room night after the discharge |  | D |
| 10 | Contractor | contractor | Text 100 | Yes | `ContractorEnName`. Finds the account and the insurer | Bupa | D |
| 11 | Contractor client | client_name | Text 200 | No | `ContractorClientEnName`. Saved only. No figure uses it | DEMO client | D |
| 12 | Hospital | hospital | Whole number | Yes | `EntityID`. Finds the business unit. **To confirm** | 7 | D |
| 13 | Visit class | visit_class | Text 60 | Yes | `VisitClassification`. OPD, ER or inpatient, as a text. **To confirm** | DEMO OPD | D |
| 14 | Room class | room_class | Text 60 | No | `RoomClassEnName`. ICU or INP. **To confirm** | ICU | D |
| 15 | Main Visit Specialty | specialty | Text 100 | Yes | `Mainevisit`. Main Visit Specialty. The specialty of every service of the visit | Orthopedics | D |
| 16 | Specialty of the service | service_specialty | Text 100 | No | `SpecialtyEnName`. Saved only. The figures use Main Visit Specialty | Radiology | D |
| 17 | Visit doctor | visit_doctor | Text 100 | OPD and ER: yes | `VisitDoctorName`. The doctor of a charge in OPD and ER | Dr B | D |
| 18 | Admitted doctor | admitted_doctor | Text 100 | INP and ICU: yes | `AdmittedDoctorEnName`. The doctor of a charge in INP and ICU | Dr C | D |
| 19 | Service ID | service_id | Text 30 | No | `ServiceID`. Saved only. The number of the service in Dotcare | 5001 | D |
| 20 | Service code | service_code | Text 50 | Yes | `ProductCode`. Exclusion codes, service rows | DEMO-R02 | D |
| 21 | Service name | service_name | Text 200 | Yes | `ServiceEnName`. Name on the screen | MRI | D |
| 22 | Service code of the insurer | insurer_code | Text 50 | No | `ProductContractorCode`. Saved only. Needed if the exclusion list has the codes of the insurer | DEMO-B02 | D |
| 23 | Service name of the insurer | insurer_service_name | Text 200 | No | `ProductContractorEnName`. Saved only. Name of the service at the insurer | MRI | D |
| 24 | Category | category | Text 60 | Yes | `ProductClassification`. Charge by type, medication, room nights. **To confirm** | Radiology | D |
| 25 | Quantity | quantity | Decimal | Yes | `Quantity`. Nights of a room line, quantity of a service | 1 | D |
| 26 | Unit price | unit_price | Decimal 2 | Yes | `UnitPrice`. Medication price rule in INP and ICU. One unit | 1,600.00 | D |
| 27 | Company share | company_share | Decimal 2 | Yes | `CompanyShare`. The amount that counts. The whole line | 1,040.00 | D |
| 28 | Package ID | package_id | Text 30 | No | `ServicePackageID`. Package stays, only in INP and ICU |  | D |
| 29 | Diagnosis | diagnosis | Text 2,000 | No | `AllDiagnoses`. Rows by diagnosis. One text, without a code | Knee pain | D |

**Every row counts.** Dotcare sends only rows that are done and billed, so there is no check of it and no column for it (Hussain, 28 Dec).

**Never saved,** because no figure uses it: patient name, identity number, insurance card, policy number, name of the person who booked.

**Not calculated here.** The department (OPD, ER, INP, ICU), the reason "Not in limit" and the nights are found by the page. So a new exclusion code or a new mapping works at once.

**Room class is on every inpatient row,** also on a lab test. Only a row with the category of a room night may count as nights. `toLine` does this.

### 3.3 Specialty
A copy of today, with one more field.

| No. | Field name | Technical name | Type | Required | Key or link | Example | From |
|---|---|---|---|---|---|---|---|
| 1 | Name | specialty | Text 100 | Yes | PK. The same name as in Service Line | Orthopedics | D |
| 2 | Open to campaigns | campaign_open | Yes or no | Yes | New | Yes | U |

### 3.4 Account
The same as today.

| No. | Field name | Technical name | Type | Required | Key or link | Example | From |
|---|---|---|---|---|---|---|---|
| 1 | Account ID | account_id | Text 20 | Yes | PK | bupa | A |
| 2 | Account name | account_name | Text 100 | Yes |  | Bupa | U |
| 3 | Dotcare account code | dotcare_account_code | Text 50 | Yes | One account has one code | Bupa | U |
| 4 | Active | is_active | Yes or no | Yes |  | Yes | U |

### 3.5 Business unit
The same as today.

| No. | Field name | Technical name | Type | Required | Key or link | Example | From |
|---|---|---|---|---|---|---|---|
| 1 | Business unit code | business_unit_code | Text 20 | Yes | PK | AHJ | D |
| 2 | Name | business_unit_name | Text 100 | Yes |  | AHJ | D |
| 3 | Country | country | Text 50 | Yes |  | Saudi Arabia | D |

## 4. Tables that change, and tables that stay

| Table | New? | Main fields |
|---|---|---|
| Limit rule | Change | Insurer, business unit AHJ, limit group, limit, warning from, over limit from, above tolerance from, patients or nights needed, busy day, valid from, valid to |
| Exclusion code | New | 8 columns: insurer, service code, service name, category, and Yes or No for OPD, ER, INP and ICU. No dates and no approval |
| **Price exclusion rule** | **Not needed now** | The price above which INP and ICU medication does not count is one System setting (`medication_price`). A table is needed only when a second insurer or category has its own price |
| Scenario rule, Rule action | New | Part 4.1 and 4.2. The four tables Rule condition, Condition item, Rule check and Rule action item of 27 Dec are not needed any more |
| Action type | Change | Part 4.3. The list exists today. New: direction, result measured by, is a campaign, always needs approval, what it can be about, limit groups, text for the team |
| Team | New | Part 4.3 |
| Action | Change | **Source** (Rule, AI, Person), **rule action** that made it (empty for AI and Person), reason text, states of BUSINESS-RULES.md, sent by (rule or person), answered by, note, marks Overdue and Send failed, reminder sent on, escalated on, level, due date, result check date, expected average before and after, account average before and after, result |
| Action specialty | New | Action, specialty, new patients a day before and after |
| Alert | Change | **Scenario rule** that raised it, date, level and item, basis, status, **figure of that day**, reason, message, acknowledged by |
| Subscription | **Left behind** | A scenario rule with an alert replaces it (RULE-69) |
| System setting | Change | New: see `code/first-rows.js`. It has all 25 settings with name, unit and first value |
| **Own limit** | **Not needed** | It was only in the prototype. The target is calculated |

Any other table of today that is not in this document is not used by the new version. Akmal checks this against his list of tables.

"Unmapped source value" exists today and stays. A line with an unknown department or specialty waits there and is not counted.

### 4.1 Scenario rule
One rule: WHEN this is true, THEN make these tasks and alerts (RULE-23, 59 to 63). **An empty field = the line is not ticked.**

| No. | Field name | Technical name | Type | Required | Key or link | Example | From |
|---|---|---|---|---|---|---|---|
| 1 | Rule | rule_id | Text 10 | Yes | PK | SR-01 | A |
| 2 | Name | name | Text 100 | Yes |  | Over limit: move campaigns | U |
| 3 | Account | account | Text 20 | Yes | → Account | Bupa | A |
| 4 | Business unit | business_unit | Text 20 | Yes | → Business unit | AHJ | A |
| 5 | Limit group | limit_group | Choice: OPD, INP, ICU | Yes | OPD = OPD and ER. INP and ICU: only fields 6 and 7 | OPD | U |
| 6 | Status of the account, or worse | account_status | Choice: Warning, Over limit, Above tolerance | No | The percentages stand in Limit rule | Over limit | U |
| 7 | Now or expected | status_of | Choice: Now, Expected | Yes | First value Now. Only used with field 6 | Now | U |
| 8 | Specialty or doctor | look_at | Choice: Specialty, Doctor | No |  | Specialty | U |
| 9 | Names | names | Text 1000 | No | The chosen specialties or doctors: exactly the values that the lines use (`specialty`, `doctor`). Between them "; ". Empty = any | Cardiology; Orthopedics | U |
| 10 | Above target by, % | above_target_pct | Decimal, 0 to 1,000 | Only with field 8, when 10a is empty | 0 = above the target | 30 | U |
| 10a | Average from (SAR) | average_from | Whole number, 1 to 100,000 | Only with field 8, when 10 is empty | A direct number a patient, in place of the target. Exactly this number counts | (empty) | U |
| 11 | Fewer patients than, % | patients_below_pct | Decimal, 1 to 100 | No | Against the same day last month | 90 | U |
| 12 | On | on | Yes or no | Yes |  | Yes | U |
| 13 | Changed by, changed at | changed_by, changed_at | Text, date and time | Yes | The later save of two people is stopped | Admin A, 27 Jan 2027 13:00 | A |

### 4.2 Rule action
One THEN line. A rule has one or more. An alert needs only the fields 1 to 3 and 5.

| No. | Field name | Technical name | Type | Required | Key or link | Example | From |
|---|---|---|---|---|---|---|---|
| 1 | Rule action | rule_action_id | Text 20 | Yes | PK = rule + number of the line | SR-01-1 | A |
| 2 | Rule | rule_id | Text 10 | Yes | → Scenario rule | SR-01 | A |
| 3 | Kind | kind | Choice: Task, Alert | Yes | RULE-61, RULE-69 | Task | U |
| 4 | Action type | action_type | Text 100 | Only for a task | → Action type | Increase campaign volume | U |
| 5 | For | for_whom | Choice: The ones found, Chosen specialties, Whole account | Yes | "The ones found" needs field 8 of the rule | Chosen specialties | U |
| 6 | Specialties | specialties | Text 1000 | Only for "Chosen specialties" | Exactly the names of the table Specialty. Between them "; " | Dermatology | U |
| 7 | Team | team | Text 50 | Only for a task | → Team. Two teams = two lines | Networking | U |
| 8 | Due in days | due_days | Whole number | Only for a task | 1 to 999 | 2 | U |
| 9 | Sending | sending | Choice: With approval, Without approval | Only for a task | Fixed to "With approval" for doctor, HR and follow-up tasks, and for every action that an Admin added | Without approval | U |
| 10 | Ended | ended | Yes or no | Yes | A removed line stays, if a task points to it | No | A |

**Names in one field, PROPOSED:** one text field holds the names. The code compares them with the lines, so a code or another spelling finds nobody, and there is no error. The code files get a list. The other way is two extra link tables. Akmal decides.

### 4.3 Action type, and Team
Two small lists that every rule chooses from. An Admin adds rows (RULE-67).

| Table | Field name | Technical name | Type | Required | Key or link | Example | From |
|---|---|---|---|---|---|---|---|
| Action type | Name | action_name | Text 100 | Yes | PK. Two names cannot be the same | Open more appointment slots for new patients | U |
| Action type | Direction | direction | Choice: Increase, Decrease, None | Yes | Two opposite campaign directions wait for a choice (RULE-28). An added action has None | Increase | U |
| Action type | Result measured by | measured_by | Choice: Account, Item | Yes | RULE-35. Item = the specialty or doctor of the task | Account | U |
| Action type | Is a campaign | campaign | Yes or no | Yes | Only for specialties that are open to campaigns | Yes | U |
| Action type | Always needs approval | approval_fixed | Yes or no | Yes | Yes for every added action | No | A |
| Action type | Can be about | about | Choices: Account, Specialty, Doctor | Yes | "For" offers only these | Specialty | U |
| Action type | Limit groups | groups | Choices: OPD, INP, ICU | Yes | The form offers it only there | OPD | U |
| Action type | Text for the team | team_text | Text 300 | No | Empty = the name of the rule. No amounts, no patient IDs | Bring new patients to these specialties: | U |
| Action type | State | state | Choice: Active, Off | Yes | Off = not in the form, old tasks keep it | Active | U |
| Team | Name | team_name | Text 50 | Yes | PK | Networking | U |
| Team | Address | address | Text 200 | Yes | Email or Teams. Without it nothing can be sent | | U |
| Team | Manager | manager | Text 100 | Yes | Is told when a task is late | Networking manager | U |
| Team | Always needs approval | approval_fixed | Yes or no | Yes | Yes for HR | No | A |
| Team | State | state | Choice: Active, Off | Yes | Off = no new tasks | Active | U |

### 4.4 Fields of the other tables
The technical names are the names in the code (`code/engine.js` and `code/rules.js`). For a table that exists today, Akmal compares them with the names in the app. PROPOSED.

**Limit rule.** Changes: one new field, Above tolerance from.

| No. | Field name | Technical name | Type | Required | Key or link | Example | From |
|---|---|---|---|---|---|---|---|
| 1 | Rule ID | rule_id | Text 10 | Yes | PK | LR-04 | A |
| 2 | Account | account | Text 20 | Yes | → Account | bupa | U |
| 3 | Business unit | business_unit | Text 20 | Yes |  | AHJ | U |
| 4 | Limit group | limit_group | Choice: OPD and ER, INP, ICU | Yes | In the code: OPD, INP, ICU | OPD and ER | U |
| 5 | Limit | limit_amount | Decimal 2 | Yes | Above 0. For one patient, or for one night | 1,150.00 | U |
| 6 | Warning from, % | warning_from | Whole number | Yes | Below Over limit from | 90 | U |
| 7 | Over limit from, % | over_from | Whole number | Yes |  | 100 | U |
| 8 | Above tolerance from, % | tolerance_from | Whole number | No | New. Above Over limit from. Empty = no such status | 120 | U |
| 9 | Patients or nights needed | min_count | Whole number | Yes | Fewer = "Not enough data" | 50 | U |
| 10 | Busy day above, % | busy_day_above | Whole number | Yes |  | 120 | U |
| 11 | Valid from, valid to | valid_from, valid_to | Date | From: yes | Two rules of one group never cover the same day | 1 Jan 2027 | U |

**Exclusion code.** New. A code that is not in the limit (RULE-11, 12).

| No. | Field name | Technical name | Type | Required | Key or link | Example | From |
|---|---|---|---|---|---|---|---|
| 1 | Insurer | insurer | Text 100 | Yes | PK with 2. → Account, by its name | Bupa | U |
| 2 | Service code | service_code | Text 50 | Yes | PK with 1. Compared with Product Code of Service Line | DEMO-R02 | U |
| 3 | Service name | service_name | Text 200 | Yes | Only to read. Never used to match | MRI | U |
| 4 | Category | category | Text 60 | Yes | Shown as the reason | MRI | U |
| 5 | Excluded in OPD | excluded_opd | Yes or no | Yes | Yes = not in the limit in OPD | No | U |
| 6 | Excluded in ER | excluded_er | Yes or no | Yes | Yes = not in the limit in ER | No | U |
| 7 | Excluded in INP | excluded_inp | Yes or no | Yes | Yes = not in the limit in INP | Yes | U |
| 8 | Excluded in ICU | excluded_icu | Yes or no | Yes | Yes = not in the limit in ICU | Yes | U |

- **The rule:** a line is not in the limit when its insurer and code are in this table, and the column of its department says Yes. The patient still counts.
- **Same text:** capital letters, small letters and spaces around the code make no difference. A code is always a text, never a number: "0012" is not "12".
- **At once, for all months.** There are no dates and no approval. After a change the actual and the target of every month are calculated again. The Activity log keeps who changed what, and when.
- **Only Yes or No.** "Confirm" is not a value. Use No until the claims team answers, so the service counts.
- **Read all rows.** The list can have more than 5,000 rows, and Dataverse gives 5,000 at a time. If you read only the first page, codes are missing and there is no error.

**Action.** Changes. One task for one team.

| No. | Field name | Technical name | Type | Required | Key or link | Example | From |
|---|---|---|---|---|---|---|---|
| 1 | Action ID | action_id | Text 10 | Yes | PK | ACT-1001 | A |
| 2 | Source | source | Choice: Rule, Person | Yes | Later also AI | Rule | A |
| 3 | Rule, and line of the rule | rule_id, action_line | Text 10, whole number | Only for a rule | → Scenario rule, Rule action | SR-04, 1 | A |
| 4 | Action type | action_type | Text 100 | Yes | → Action type | Review specialty charge | A or U |
| 5 | Team | team | Text 50 | Yes | → Team | OPD Coordinators | A or U |
| 6 | Limit group | limit_group | Choice: OPD and ER, INP, ICU | Yes |  | OPD and ER | A |
| 7 | Level | level | Choice: Account, Specialty, Doctor, Service | Yes |  | Specialty | A |
| 8 | Item | item | Text 300 | Yes | The names as shown | Orthopedics | A |
| 9 | Key against a second task | key | Text 200 | Only for a rule | Action, team, group and item | Review specialty charge, OPD Coordinators, OPD, Orthopedics | A |
| 10 | Direction, campaign | direction, campaign | Choice, yes or no | Yes | Copy of the action type | Decrease, No | A |
| 11 | Reason | reason | Text 1,000 | Yes | With amounts. Only Insurance sees it | Orthopedics averages 1,877 against its target today of 1,547 | A |
| 12 | Text for the team | team_text | Text 300 | Yes | No amounts, no patient IDs | This specialty is above its target | A or U |
| 13 | Kept by hand | keep | Yes or no | Yes | Yes = the rule does not take it back | No | U |
| 14 | State | state | Choice: Suggested, Open, Acknowledged, In progress, Done, Not feasible, Rejected, Expired, Cancelled | Yes | Moves: mayMove in rules.js | Suggested | A or U |
| 15 | Created on, due on, ended on | created_on, due_on, ended_on | Date | First two: yes |  | 26 Jan 2027 | A or U |
| 16 | Sent on, sent by | sent_on, sent_by | Date, text 50 | No | A person, or "Rule" | 26 Jan 2027, Rule | A |
| 17 | Send failed | send_failed | Choice: Email, Teams message | No | Empty = no failure |  | A |
| 18 | Tell when late | escalate_to | Text 100 | Yes |  | Medical director | A or U |
| 19 | Insurance reminded on, team reminded on, manager told on | review_reminder_on, reminder_on, escalated_on | Date | No | Each only once | 28 Jan 2027 | A |
| 20 | Answered by, note | answered_by, note | Text 50, text 500 | Note: for Rejected, Not feasible, Cancelled |  | Checked with the physician | U |
| 21 | Result measured by, measured item | measured_by, measured_item | Choice: Account, Specialty, Doctor, None; text 60 | Yes | RULE-35 | Specialty, Orthopedics | A |
| 22 | Expected average before, after | average_before, average_after | Decimal 2 | After sending, after the check | RULE-35 | 1,877.00 | A |
| 23 | Account average before, after | account_before, account_after | Decimal 2 | After sending, after the check |  | 1,343.87 | A |
| 24 | Result | result | Choice: Improved, No improvement | No | After {7} days | Improved | A |
| 25 | Ordering problem found | problem_found | Choice: Yes, No | Only for Clinical Governance | Yes = HR review is suggested | No | U |

**Action specialty.** New. The list of a campaign or invite task, one row for each specialty.

| No. | Field name | Technical name | Type | Required | Key or link | Example | From |
|---|---|---|---|---|---|---|---|
| 1 | Row ID | action_specialty_id | Text 20 | Yes | PK | ACT-1001-1 | A |
| 2 | Action | action_id | Text 10 | Yes | → Action | ACT-1001 | A |
| 3 | Specialty | specialty | Text 60 | Yes | → Specialty. In the code: items | Dermatology | A |
| 4 | New patients a day, before and after | new_before, new_after | Decimal 1 | No | For information only | 4.1 | A |

**Subscription.** Not in the new version. A scenario rule with an alert replaces it (RULE-69). Copy each active subscription of today to a rule first. Keep the old table as history.

**Alert.** Changes. It stays when the figures are corrected later.

| No. | Field name | Technical name | Type | Required | Key or link | Example | From |
|---|---|---|---|---|---|---|---|
| 1 | Alert ID | alert_id | Text 100 | Yes | PK = limit group + month + level + item + basis + event + status. The rule is not in the key: two rules give one alert | OPD-2027-01-Account-Bupa-M-S-2 | A |
| 2 | Rule | rule_id | Text 10 | Yes | → Scenario rule | SR-06 | A |
| 3 | Limit group | limit_group | Choice: OPD and ER, INP, ICU | Yes |  | OPD and ER | A |
| 4 | Date | alert_on | Date | Yes |  | 8 Jan 2027 | A |
| 5 | Level, item | level, item | Choice: Account, Department, Specialty, Doctor, Service; text 300 | Yes |  | Account, Bupa | A |
| 6 | Basis | basis | Choice: Month to date, Forecast | Yes |  | Month to date | A |
| 6a | What it says | event | Text 40 | Yes | Status, Few patients, Above target, Average, or the rule ID. The code compares it, so that the same alert comes once | Status | A |
| 7 | Status | status | Choice: Warning, Over limit, Above tolerance | Only for the account |  | Over limit | A |
| 8 | Figure of that day, % | figure_pct | Decimal 2 | No | Account: used %. Others: % above the target today | 104.31 | A |
| 9 | Reason | reason | Text 1,000 | Yes | For the screen. It can name a doctor | Used 104.3% of the limit | A |
| 10 | Message | message | Text 300 | Yes | For Teams. No amounts, no patient IDs | Bupa: Over limit. Used 104.3% of the limit | A |
| 11 | Message sent on | sent_on | Date and time | No | Empty = not sent yet | 8 Jan 2027 13:00 | A |
| 12 | Send failed | send_failed | Yes or no | Yes |  | No | A |
| 13 | Acknowledged by, on | acknowledged_by, acknowledged_on | Text 50, date | No |  | User A | U |

**System setting.** Changes. One row for each setting. The 25 first rows are in `code/first-rows.js`.

| No. | Field name | Technical name | Type | Required | Key or link | Example | From |
|---|---|---|---|---|---|---|---|
| 1 | Key | setting_key | Text 40 | Yes | PK | top_number | A |
| 2 | Name | setting_name | Text 100 | Yes |  | Top number | A |
| 3 | Unit | unit | Text 40 | Yes |  | rows | A |
| 4 | Value | setting_value | Text 60 | Only some may be empty |  | 5 | U |
| 5 | Version of all settings | settings_version | Whole number | Yes | One number for all. It goes up with each change of a setting, limit, code or rule. An old page may not save a task or a rule: pageIsOld compares it | 12 | A |

**Map source values.** Exists today as "Unmapped source value".

| No. | Field name | Technical name | Type | Required | Key or link | Example | From |
|---|---|---|---|---|---|---|---|
| 1 | Source value | source_value | Text 100 | Yes | PK with the kind | BUPA ARAMCO | D |
| 2 | Kind | kind | Choice: Contractor, Hospital, Visit class, Room class, Specialty | Yes |  | Contractor | D |
| 3 | Counts for | maps_to | Text 60 | No | Empty = its lines wait, and do not count. Visit class: 1 = OPD, 4 = ER, 2 = Inpatient. Room class: ICU or INP | bupa | U |

**Activity log.** Exists today.

| No. | Field name | Technical name | Type | Required | Key or link | Example | From |
|---|---|---|---|---|---|---|---|
| 1 | When, who | logged_at, user_name | Date and time, text 50 | Yes | "System" for the app | 27 Jan 2027 06:05, System | A |
| 2 | What | event | Text 60 | Yes |  | Rule changed | A |
| 3 | Record, field | record, field | Text | Record: yes |  | LR-04, Limit (SAR) | A |
| 4 | Old value, new value | old_value, new_value | Text 300 | No | No patient IDs | 1,000, 1,150 | A |
| 5 | Note | note | Text 500 | No |  |  | U |

**Changed rules.** A line that is taken out is ended, not deleted, when an Action points to it. Each change is in the Activity log with the old and the new sentence.

## 5. What IT must still confirm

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

## 6. States

| Item | States and moves | Who |
|---|---|---|
| Load run | Waiting → Running → Complete, On hold or Failed. On hold → Complete or Running. Failed → Running | The app. An Admin for On hold |
| Service Line | Active, Cancelled or Credit, as Dotcare sends it in the newest load | Dotcare |
| Exclusion code | No states. Each column is Yes or No. Each change is in the Activity log | An Admin |
| Scenario rule | Off ↔ On. Never deleted | An Admin |
| Action | See BUSINESS-RULES.md, States of an action | Insurance and the owner team |

**Nothing is deleted by the app.** Months, rules and codes stay. Only the older copy of the same month is removed, after a newer load is Complete. How long lines with a patient ID may be kept is an open decision (27), before real data comes in.

## 7. Who can do what

| Role | Limit status, Targets, Drill-down | Diagnosis | Loads (System settings) | Suggestions | Send actions | Exclusions | Scenario rules | Patient list for a task | Doctor names |
|---|---|---|---|---|---|---|---|---|---|
| Insurance Admin | See | See | See, accept a load, load again | See, decide | Yes | Add, change, import | Create, change, switch off | See | Yes |
| Insurance team | See | See | No | See, decide | Yes | See | See | See | Yes |
| OPD Coordinator | See, own business unit | No | No | See, own tasks | No | No | No | No | Yes |
| Management | See | See | No | See | No | See | See | No | Yes |
| CRM, Contact Center | No | No | No | Only their own sent tasks | No | No | No | Only for their own task, IDs only | Yes |
| Networking, Medical Audit, Pharmacy, Clinical Governance, HR | No | No | No | Only their own sent tasks | No | No | No | No | Yes |

Doctor names for all roles: decided by Hussain, 27 Dec. Diagnosis, Loads and patient list are PROPOSED.

**Health data.** A patient ID together with a diagnosis is health data. The app never holds a patient name. A message never holds a patient ID. Until the privacy owner agrees, only invented data is used.

## 8. Checks and open points

| Check | Result |
|---|---|
| Each new table has a rule | Yes: RULE-47, 48 (Load run), 53 to 57 (Service Line), 11, 12 (Exclusion code), 23 and 59 to 61 (Scenario rule, Rule action) |
| Each measure has its columns | Yes, see MEASURES.md. A test compares the table Service Line with `code/columns.js` |
| Each state has a way out | Yes, part 6 |
| Tables without a use | None. Own limit is taken out |

A test set is in `code/`: `test-lines.csv`, with the expected result of each measure in `test-expected.csv`.

## 9. Compared with the agreed model of 17 December

Source: the PDF of Hussain and Akmal, 17 Dec 2026, 16 tables. The app is built on it. It is older than the changes, so it gets updated (Hussain, 28 Dec). This is the updated comparison of 28 Dec.

| # | In the model of 17 Dec | Now |
|---|---|---|
| 1 | Visit, Charge, Night stay, Doctor and Diagnosis are five tables | One table, Service Line. PROPOSED |
| 2 | Charge has one "Amount (SAR)" | Company share counts. The net amount is not loaded |
| 3 | Charge has "Billed on" and "Line status" | Not needed: every row that Dotcare sends is done and billed. A cancelled line: question 1 of part 5 |
| 4 | Charge has "Done by" one doctor | OPD and ER: the doctor of the visit. INP and ICU: the admitted doctor |
| 5 | Specialty has an ID | Dotcare sends the name. The name is the key |
| 6 | Daily result: one row for each limit rule and day | Not saved. The page calculates it |
| 7 | Alert subscription | Scenario rules send the alerts. The Teams chat moves to System settings |
| 8 | No table for exclusion codes, rules or teams | New: Exclusion code, Scenario rule, Rule action, Team |
| 9 | Action has one specialty | One campaign task has a list: Action specialty. Decided |
| 10 | Action is linked to a Limit rule, an Alert and a Diagnosis | It is linked to the Scenario rule that made it, and holds the limit group and the item |
| 11 | "Headroom", "Ceiling", Warning from 95% | Room left, Limit total, Warning from 90% as a setting |

Parts 4.1 to 4.3 are changed on 28 Dec to the simple rule form. Prototype v3 and `code/` use the same names.

