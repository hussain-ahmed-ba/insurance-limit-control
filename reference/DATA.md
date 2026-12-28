# Data

Insurance Limit Control. 27 Dec 2026. Status: **DRAFT, not approved.** For Akmal and Hussain.

**Verdict:** the app keeps its own charge lines from Dotcare. 10 new tables hold the data and the targets, and the Daily result changes (part 3). The tables for rules, exclusions and actions are in part 4. The table Own limit is not needed any more. Before Akmal builds, Dotcare must confirm 5 fields by name (part 5). The page calculates from these tables (CALCULATION-FLOW.md).

**Labels.** All tables and fields here are PROPOSED, except where a rule in BUSINESS-RULES.md says DECIDED. Technical names are suggestions.

## 1. Drawing

```mermaid
erDiagram
  LOAD_RUN ||--o{ CHARGE_LINE : "brings"
  VISIT ||--|{ CHARGE_LINE : "has"
  VISIT ||--o{ ROOM_NIGHT : "has"
  DIAGNOSIS |o--o{ VISIT : "is main reason of"
  SPECIALTY ||--o{ DOCTOR : "has"
  DOCTOR ||--o{ CHARGE_LINE : "ordered"
  SERVICE ||--o{ CHARGE_LINE : "is billed as"
  SERVICE ||--o{ EXCLUSION_CODE : "may be excluded by"
  LIMIT_RULE ||--o{ DAILY_RESULT : "gives the limit"
  DAILY_RESULT ||--o{ DAILY_TARGET : "is split into"
  MONTHLY_RESULT }o--o{ DAILY_TARGET : "gives the normal average"
  SCENARIO_RULE ||--|{ RULE_ACTION : "has THEN lines"
  ACTION_TYPE |o--o{ RULE_ACTION : "what"
  TEAM |o--o{ RULE_ACTION : "who"
  RULE_ACTION |o--o{ ACTION : "makes"
  RULE_ACTION |o--o{ ALERT : "raises"
  ACTION ||--o{ ACTION_SPECIALTY : "lists"
  LOAD_RUN {
    text load_id PK
    text flow
    text state
    datetime finished_at
  }
  VISIT {
    text visit_id PK
    text load_id FK
    text patient_id
    text department
    text main_diagnosis FK
  }
  CHARGE_LINE {
    text line_key PK
    text load_id FK
    text visit_id FK
    text department
    text ordering_doctor FK
    text service_code FK
    date service_date
    decimal company_share
    yesno billed
    text line_status
  }
  ROOM_NIGHT {
    text night_id PK
    text visit_id FK
    date night_date
    text unit
  }
  MONTHLY_RESULT {
    text month_id PK
    text level
    text item
    integer patients
    decimal counted
  }
  DAILY_RESULT {
    text result_id PK
    date result_date
    text limit_group
    decimal counted
    decimal used_pct
  }
  DAILY_TARGET {
    text target_id PK
    text result_id FK
    text level
    text item
    decimal weight
    decimal target_today
  }
  SCENARIO_RULE {
    text rule_id PK
    text name
    text limit_group
    text account_status
    text look_at
    decimal above_target_pct
    decimal average_from
    decimal patients_below_pct
    yesno on
  }
  RULE_ACTION {
    text rule_action_id PK
    text rule_id FK
    text kind
    text action_type FK
    text for_whom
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
    text state
  }
  ALERT {
    text alert_id PK
    text rule_id FK
    text item
  }
  ACTION {
    text action_id PK
    text rule_action_id FK
    text source
    text team
    text state
  }
```

## 2. Data flow

```text
Dotcare API → Load run → Visit, Charge line                  (saved as they come, two whole months)
            → the page reads the lines                       (only of the newest complete load)
            → makes them ready, marks "Not in limit", counts (engine.js, in the page)
            → screens show the figures
            → first Insurance or Admin user: Daily result · Monthly result · Daily target  (saved once)
            → rules.js → Alert, Action → messages
```

**One rule for Akmal:** one place calculates. Every screen, alert and message uses the result of `engine.js`, never an own sum. Unique patients are always counted again for each level. They are never added up, because one patient can visit two doctors. The steps are in CALCULATION-FLOW.md, the cards in MEASURES.md.

**A load replaces, it never adds.** Dotcare sends no line ID. So each load brings the whole current month and the whole last month under its own load ID. The page reads for each month only the lines of the newest **Complete** load. The older copy of the same month is removed after that. So a load that stops in the middle changes nothing, and no month is ever deleted.

## 3. Tables for the data and the targets

All are new, only Daily result exists today and changes.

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
| 14 | Results saved | results_state | Choice: Not yet, Saving, Complete | Yes | Written by the first Insurance or Admin user. "Complete" is written last | Complete | A |
| 15 | Results saved by, at | results_by, results_at | Text, date and time | No | Written when the save starts. A second save of the same load is refused | User A | A |
| 16 | Settings version of the saved results | results_version | Whole number | No | Lower than the newest version: save again. So a rule or limit that an Admin changes works at once, not at the next load (RULE-42) | 12 | A |

### 3.2 Visit
One visit or one stay.

| No. | Field name | Technical name | Type | Required | Key or link | Example | From |
|---|---|---|---|---|---|---|---|
| 1 | Visit ID | visit_id | Text 30 | Yes | PK = load ID + visit ID, so that a load that stops changes no old visit | DEMO-V0012 | D |
| 1a | Load | load_id | Text 20 | Yes | → Load run that brought it | LD-0084 | A |
| 2 | Patient ID | patient_id | Text 30 | Yes | One ID for one person | DEMO-P0007 | D |
| 3 | Contractor | contractor | Text 50 | Yes | → Account, through "Map source values". BUPA and BUPA ARAMCO are the account Bupa | BUPA | D |
| 4 | Business unit | business_unit | Text 20 | Yes | | AHJ | D |
| 5 | Department | department | Choice: OPD, ER, INP, ICU | Yes | For OPD and ER. A stay uses the department of each line, 3.3 | OPD | D |
| 6 | Visit type | visit_type | Choice: Examination, Follow-up, One-day case, Inpatient stay | Yes | Filter, RULE-57 | Examination | D |
| 7 | Main diagnosis | main_diagnosis | Text 20 | No | → Diagnosis. Empty = "No diagnosis" | DEMO-DX04 | D |
| 8 | Visit date | visit_date | Date | Yes | | 12 Jan 2027 | D |
| 9 | Discharge date | discharge_date | Date | No | Only for a stay | 15 Jan 2027 | D |
| 10 | Package | package_code | Text 30 | No | Filled = package stay, RULE-56 | DEMO-PK1 | D |

### 3.3 Charge line
One charge of one service. The largest table.

| No. | Field name | Technical name | Type | Required | Key or link | Example | From |
|---|---|---|---|---|---|---|---|
| 1 | Line key | line_key | Text 40 | Yes | PK = load ID + number of the line in the load. Dotcare sends no line ID | LD-0084-0031 | A |
| 2 | Visit | visit_id | Text 30 | Yes | → Visit of the same load | DEMO-V0012 | D |
| 3 | Load | load_id | Text 20 | Yes | → Load run that brought it | LD-0084 | A |
| 4 | Service date | service_date | Date | Yes | Decides the day and the month | 12 Jan 2027 | D |
| 4a | Department of this charge | department | Choice: OPD, ER, INP, ICU | Yes | Decides the limit. A stay can have ICU and INP lines | OPD | D |
| 4b | Business unit | business_unit | Text 20 | Yes | AHJ first | AHJ | D |
| 4c | Room class | room_class | Choice: ICU, Ward | Only room lines | For the nights, RULE-55 | Ward | D |
| 4d | Time of the room line | service_time | Time | Only room lines | Which unit is the last one of the day | 14:10 | D |
| 5 | Ordering doctor | ordering_doctor | Text 20 | Yes | → Doctor, RULE-54 | DEMO-DR02 | D |
| 6 | Service or product code | service_code | Text 30 | Yes | → Service | DEMO-R02 | D |
| 7 | Quantity | quantity | Decimal | Yes | Below 0 for a credit | 1 | D |
| 8 | Unit price | unit_price | Decimal 2 | Yes | Contract price, for RULE-09 | 1,600.00 | D |
| 9 | Net amount | net_amount | Decimal 2 | Yes | After discount, before patient share, without tax. Counts only if the setting says so | 1,600.00 | D |
| 10 | Tax | tax_amount | Decimal 2 | No | Kept apart | 0.00 | D |
| 11 | Company share | company_share | Decimal 2 | Yes | The amount that counts, RULE-02 | 1,312.00 | D |
| 12 | Patient share | patient_share | Decimal 2 | Yes | | 288.00 | D |
| 13 | Line status | line_status | Choice: Active, Cancelled, Credit | Yes | A cancelled line does not count. A credit has a minus | Active | D |
| 14 | Billed | billed | Yes or no | Yes | Only billed lines count. The real field name comes from Dotcare | Yes | D |

The reason "Not in limit" is not saved on the line. The page finds it again with the code list, so a new code works at once.

### 3.4 Room night
One patient, one night. **It is a calculation of the page, not a table to save.** Replaces the old table "Night stay" (RULE-55). A room line with quantity 3 gives 3 rows.

| No. | Field name | Technical name | Type | Required | Key or link | Example | From |
|---|---|---|---|---|---|---|---|
| 1 | Night ID | night_id | Text 40 | Yes | PK = patient + date | DEMO-P0044-0112 | A |
| 2 | Visit | visit_id | Text 30 | Yes | → Visit | DEMO-V0044 | A |
| 3 | Night date | night_date | Date | Yes | One row for one date | 12 Jan 2027 | A |
| 4 | Unit | unit | Choice: ICU, Ward | Yes | From the department of the room line | ICU | D |
| 5 | Source line | line_key | Text 40 | Yes | → Charge line of the room, the last one of that date | LD-0084-0105 | A |

### 3.5 Diagnosis, 3.6 Specialty, 3.7 Doctor, 3.8 Service

| Table | Field name | Technical name | Type | Required | Key or link | Example | From |
|---|---|---|---|---|---|---|---|
| Diagnosis | Code | diagnosis_code | Text 20 | Yes | PK | DEMO-DX04 | D |
| Diagnosis | Name | diagnosis_name | Text 200 | Yes | | Knee pain | D |
| Specialty | Name | specialty | Text 60 | Yes | PK | Orthopedics | D |
| Specialty | Open to campaigns | campaign_open | Yes or no | Yes | Replaces "Campaign permission" | Yes | U |
| Doctor | Code | doctor_code | Text 20 | Yes | PK | DEMO-DR02 | D |
| Doctor | Name | doctor_name | Text 100 | Yes | Staff data | Dr B | D |
| Doctor | Specialty | specialty | Text 60 | Yes | → Specialty | Orthopedics | D |
| Service | Code | service_code | Text 30 | Yes | PK | DEMO-R02 | D |
| Service | Name | service_name | Text 200 | Yes | | MRI | D |
| Service | Category | category | Text 60 | Yes | For "Charge by type" | Radiology | D |

### 3.9 Daily result
One row for each day and limit group. It is the proof of what the screen showed. The page saves it once for each load, by the key. A row that is there is written over on the same day, never added. Past days stay.

| No. | Field name | Technical name | Type | Required | Key or link | Example | From |
|---|---|---|---|---|---|---|---|
| 1 | Result ID | result_id | Text 30 | Yes | PK = date + limit group | 2027-01-26-OPD | A |
| 2 | Date | result_date | Date | Yes | Day in Saudi Arabia | 26 Jan 2027 | A |
| 3 | Limit group | limit_group | Choice: OPD and ER, INP, ICU | Yes | | OPD and ER | A |
| 4 | Limit rule | rule_id | Text 10 | Yes | → Limit rule | LR-04 | A |
| 5 | Limit | limit_amount | Decimal 2 | Yes | Copy of that day | 1,150.00 | A |
| 6 | Full day | is_full_day | Yes or no | Yes | RULE-53 | Yes | A |
| 7 | Eligible charge | eligible | Decimal 2 | Yes | | 200,000.00 | A |
| 8 | Not in limit | excluded | Decimal 2 | Yes | | 14,600.00 | A |
| 9 | Counted charge | counted | Decimal 2 | Yes | = eligible − not in limit | 185,400.00 | A |
| 9a | Not billed yet | not_billed | Decimal 2 | Yes | Shown apart, does not count. PROPOSED | 3,200.00 | A |
| 9b | Load | load_id | Text 20 | Yes | → Load run that these figures come from | LD-0084 | A |
| 9c | Calculated later | calculated_later | Yes or no | Yes | Nobody opened the app on that day | No | A |
| 10 | Amount that counts | amount_basis | Choice: Company share, Net amount | Yes | Copy of the setting of that day | Company share | A |
| 11 | Patients or nights | patients | Whole number | Yes | | 150 | A |
| 12 | Average, limit total, used % | average, limit_total, used_pct | Decimal 2 | Yes | | 1,236.00 | A |
| 13 | Status | status | Choice: Not enough data, Within limit, Warning, Over limit, Above tolerance | Yes | From the exact used %, not from the saved one with 2 decimals | Over limit | A |
| 14 | New a day, last 7 days and since day 1 | new_7, new_month | Decimal 2 | No | | 35.00 | A |
| 15 | Expected patients, charge, used % | exp_patients, exp_charge, exp_used_pct | Decimal 2 | No | Fields 15 to 18: the worse of the two paces | 1,135 | A |
| 16 | Allowed a day | allowed_day | Decimal 2 | No | | 39,297.62 | A |
| 17 | Highest average per new patient | per_new_patient | Decimal 2 | No | | 1,122.79 | A |
| 18 | Smallest loss | smallest_loss | Decimal 2 | No | | 0.00 | A |
| 19 | Met or missed | day_result | Choice: Met, Missed | No | Only full days | Met | A |
| 20 | Packages, one-day cases: cases and amount | pk_cases, pk_amount, dc_cases, dc_amount | Number | No | INP only, RULE-56 | 3 | A |

### 3.10 Monthly result
Base for the normal average (RULE-49, step 1). One row for each month, level and item.

| No. | Field name | Technical name | Type | Required | Key or link | Example | From |
|---|---|---|---|---|---|---|---|
| 1 | Row ID | month_id | Text 200 | Yes | PK = month + level + the full path: department, specialty, doctor | 2026-12-SP-OPD-Orthopedics | A |
| 2 | Month | month | Date, day 1 | Yes | | 1 Dec 2026 | A |
| 3 | Level | level | Choice: Total, Department, Specialty, Doctor, Type | Yes | | Specialty | A |
| 4 | Item | item | Text 60 | Yes | With the department, when a specialty has two | Orthopedics | A |
| 5 | Patients | patients | Whole number | Yes | Counted for this item, never added up | 120 | A |
| 6 | Counted charge | counted | Decimal 2 | Yes | Approved codes are out, RULE-51 | 170,000.00 | A |
| 7 | Not in limit | excluded | Decimal 2 | Yes | | 0.00 | A |
| 8 | Full month | is_full | Yes or no | Yes | Only full months give weights | Yes | A |

### 3.11 Daily target
The target as shown that day (RULE-49 to RULE-52).

| No. | Field name | Technical name | Type | Required | Key or link | Example | From |
|---|---|---|---|---|---|---|---|
| 1 | Row ID | target_id | Text 200 | Yes | PK = result + level + the full path (`path` in the code). A specialty can be in OPD and in ER, and a doctor in two specialties | 2027-01-26-SP-OPD-Orthopedics | A |
| 2 | Daily result | result_id | Text 30 | Yes | → Daily result | 2027-01-26-OPD | A |
| 3 | Level | level | Choice: Department, Specialty, Doctor | Yes | | Specialty | A |
| 4 | Item, and the item above | item, parent_item | Text 60 | Yes | | Orthopedics, OPD | A |
| 5 | Patients so far | patients | Whole number | Yes | | 50 | A |
| 6 | Normal average | normal_avg | Decimal 2 | Yes | | 1,600.00 | A |
| 7 | Source of the normal average | normal_source | Choice: Own history, Specialty, Department | Yes | RULE-51 | Own history | A |
| 8 | Normal charge | normal_charge | Decimal 2 | Yes | = 5 × 6 | 80,000.00 | A |
| 9 | Weight | weight | Decimal 6 | Yes | Inside the item above | 0.434783 | A |
| 10 | Target today | target_today | Decimal 2 | Yes | | 1,500.00 | A |
| 11 | Counted charge | counted | Decimal 2 | Yes | | 85,000.00 | A |
| 12 | Plus or minus | plus_minus | Decimal 2 | Yes | = 11 − 10 × 5, with the exact target | 10,000.00 | A |
| 12a | Usual charge of an invited patient | usual_charge | Decimal 2 | Specialty only | Empty = not known. RULE-30 | 1,582.00 | A |
| 13 | Against its own normal | vs_normal_pct | Decimal 1 | Yes | | 6.3 | A |
| 14 | Usually above the specialty | above_specialty | Yes or no | Doctor only | RULE-51 | No | A |

## 4. Tables that change, and tables that stay

| Table | New? | Main fields |
|---|---|---|
| Limit rule | Change | Insurer, business unit AHJ, limit group, limit, warning from, over limit from, above tolerance from, patients or nights needed, busy day, valid from, valid to |
| Exclusion code | New | Insurer, limit group, code, category, valid from, valid to, state (Proposed, Approved, Ended, Rejected), added by, approved by |
| **Price exclusion rule** | **Not needed now** | The price above which INP and ICU medication does not count is one System setting (`medication_price`). A table is needed only when a second insurer or category has its own price |
| Scenario rule, Rule action | New | Part 4.1 and 4.2. The four tables Rule condition, Condition item, Rule check and Rule action item of 27 Dec are not needed any more |
| Action type | Change | Part 4.3. The list exists today. New: direction, result measured by, is a campaign, always needs approval, what it can be about, limit groups, text for the team |
| Team | New | Part 4.3 |
| Action | Change | **Source** (Rule, AI, Person), **rule action** that made it (empty for AI and Person), reason text, states of BUSINESS-RULES.md, sent by (rule or person), answered by, note, marks Overdue and Send failed, reminder sent on, escalated on, level, due date, result check date, expected average before and after, account average before and after, result |
| Action specialty | New | Action, specialty, new patients a day before and after |
| Alert | Change | **Scenario rule** that raised it, date, level and item, basis, status, **figure of that day**, reason, message, acknowledged by |
| Subscription | **Ends in phase 6** | A scenario rule with an alert replaces it (RULE-69) |
| System setting | Change | New: see `code/first-rows.js`. It has all 25 settings with name, unit and first value |
| **Own limit** | **Not needed** | It was only in the prototype. The target is calculated |

**Account** exists today and stays. Any other table of today that is not in this document stays as it is until the last screen that reads it is replaced. Akmal checks this against his list of tables.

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
| 1 | Exclusion ID | exclusion_id | Text 10 | Yes | PK | EX-001 | A |
| 2 | Insurer | insurer | Text 20 | Yes | RULE-12. The page gives only the codes of this insurer to the calculation | Bupa | U |
| 3 | Limit group | limit_group | Choice: OPD and ER, INP and ICU | Yes | In the code: OPD or INP | OPD and ER | U |
| 4 | Code | code | Text 30 | Yes | → Service | DEMO-H01 | U |
| 5 | Category | category | Text 60 | Yes | Shown as the reason | Chemotherapy | U |
| 6 | Valid from, valid to | valid_from, valid_to | Date | From: yes | Chemotherapy starts on day 1 of a month | 1 Jan 2027 | U |
| 7 | State | state | Choice: Proposed, Approved, Ended, Rejected | Yes | Only Approved counts | Approved | A |
| 8 | Added by, approved by | added_by, approved_by | Text 50 | Added by: yes | Two different Admins | Admin A, Admin B | A |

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

**Subscription.** Not used any more after phase 6. A scenario rule with an alert replaces it (RULE-69). Copy each active subscription of today to a rule first. Keep the old table as history.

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
| 5 | Version of all settings | settings_version | Whole number | Yes | One number for all. It goes up with each change of a setting, limit, code or rule. maySave compares it | 12 | A |

**Map source values.** Exists today as "Unmapped source value".

| No. | Field name | Technical name | Type | Required | Key or link | Example | From |
|---|---|---|---|---|---|---|---|
| 1 | Source value | source_value | Text 100 | Yes | PK with the kind | BUPA ARAMCO | D |
| 2 | Kind | kind | Choice: Contractor, Department, Specialty | Yes |  | Contractor | D |
| 3 | Counts for | maps_to | Text 60 | No | Empty = its lines wait, and do not count | bupa | U |

**Activity log.** Exists today.

| No. | Field name | Technical name | Type | Required | Key or link | Example | From |
|---|---|---|---|---|---|---|---|
| 1 | When, who | logged_at, user_name | Date and time, text 50 | Yes | "System" for the app | 27 Jan 2027 06:05, System | A |
| 2 | What | event | Text 60 | Yes |  | Rule changed | A |
| 3 | Record, field | record, field | Text | Record: yes |  | LR-04, Limit (SAR) | A |
| 4 | Old value, new value | old_value, new_value | Text 300 | No | No patient IDs | 1,000, 1,150 | A |
| 5 | Note | note | Text 500 | No |  |  | U |

**Changed rules.** A line that is taken out is ended, not deleted, when an Action points to it. Each change is in the Activity log with the old and the new sentence.

## 5. What Dotcare must send

| Needed | In Hussain's list of 27 Dec? |
|---|---|
| Visit ID, patient ID, visit and discharge date, doctor, specialty, diagnosis | Yes |
| Service code, name, category, quantity, room class | Yes |
| Price, unit price, discount, tax, company share, patient share | Yes |
| Contractor, contract, billing group | Yes |

Hussain, 27 Dec: Dotcare sends all fields of this list. There is no line ID in it, so a load replaces the whole month (part 2).

**5 fields to ask for by name, before the data part is built**

| # | Field | Why | If the answer is no |
|---|---|---|---|
| 1 | Which field means "done and billed"? | Only these charges count | The build must wait. If billing is once a month, the app shows almost nothing until month end |
| 2 | Service date of each charge | Day and month of the charge | Use the visit date. Right for OPD and ER, can be wrong for a stay over two months |
| 3 | Department (OPD, ER, INP, ICU) and hospital of each charge | Decides the limit | ICU and ward cannot be split safely |
| 4 | Visit type (examination, follow-up) | Filter, and follow-up tasks | No filter for the visit type |
| 5 | Which diagnosis is the main one | Otherwise a charge counts under two | The first one |

**Also ask:** the time of a room line, if the ordering doctor can be another one than the doctor of the visit (RULE-54), if one load can send two whole months, and if Dotcare can say how many lines it sent.

And: how many lines a month, and how long one load takes.

**Also ask, for INP and ICU:**

1. Are inpatient charges billed each day, or only at discharge?
2. Is the care unit on every charge line, not only on the room line?
3. Is there one room line for each night, or one line with a quantity? Can it be half a night? Which date does it have, and is one sent for the day of discharge?
4. Is a wrong charge or a wrong night sent as cancelled, or as a minus amount?
   And which department names does AHJ send? Is "AMBULATORY" one of them, and does it count as OPD?
5. Which field marks a package?

**Do not load, because nothing uses it:** patient name, insurance card number, policy number, approval letter, statement, paid flag, warehouse. Billing group only if it marks packages.

## 6. States

| Item | States and moves | Who |
|---|---|---|
| Load run | Waiting → Running → Complete, On hold or Failed. On hold → Complete or Running. Failed → Running | The app. An Admin for On hold |
| Charge line | Active, Cancelled or Credit, as Dotcare sends it in the newest load | Dotcare |
| Exclusion code | Proposed → Approved or Rejected. Approved → Ended | Two different Admins |
| Scenario rule | Off ↔ On. Never deleted | An Admin |
| Action | See BUSINESS-RULES.md, States of an action | Insurance and the owner team |

**Nothing is deleted by the app.** Months, rules and codes stay. Only the older copy of the same month is removed, after a newer load is Complete. How long lines with a patient ID may be kept is an open decision (27), before real data comes in.

## 7. Who can do what

| Role | Limit status, Targets, Drill-down | Diagnosis | Loads (System settings) | Suggestions | Send actions | Exclusions | Scenario rules | Patient list for a task | Doctor names |
|---|---|---|---|---|---|---|---|---|---|
| Insurance Admin | See | See | See, accept a load, load again | See, decide | Yes | Add, approve another person's | Create, change, switch off | See | Yes |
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
| Each new table has a rule | Yes: RULE-47, 48 (Load run), 49 to 52 (Monthly result, Daily target), 53 (Daily result), 54 (Charge line, Doctor), 55 (Room night), 56 and 57 (Visit, Diagnosis), 23 and 59 to 61 (Scenario rule, Rule action) |
| Each measure has a table | Yes, see MEASURES.md |
| Each state has a way out | Yes, part 6 |
| Tables without a use | None. Own limit is taken out |

A test set is in `code/`: `test-lines.csv`, with the expected result of each measure in `test-expected.csv`.

## 9. Compared with the agreed model of 17 December

Source: the PDF of Hussain and Akmal, 17 Dec 2026, 16 tables. The app is built on it. It is older than the changes, so it gets updated (Hussain, 28 Dec). Items 6 and 10 are decided. The others are open.

| # | In the model of 17 Dec | Here | Ask |
|---|---|---|---|
| 1 | Charge has "Billed on" and "Line status" | "Done and billed" is an open field (part 5) | Are these two fields the answer? Does Dotcare fill "Billed on" each day, or once a month? |
| 2 | Charge has a "Charge line ID" | The list for the API has no line ID, so each load replaces two months | Does the API send the ID? With it, a load can also change single lines |
| 3 | Charge has one "Amount (SAR)" | Company share counts. Net amount is the second choice | Which amount is it? |
| 4 | Charge has "Done by" one doctor | The doctor who ordered it counts | Which doctor does the API send? |
| 5 | Table Night stay: night, unit, bed | Nights come from the room lines (RULE-55) | Does the API send Night stay? Then it is better than the room lines |
| 6 | Account has one Dotcare code | Bupa and Bupa Aramco are one account | Decided on 28 Dec: one account has one code. No change |
| 7 | Daily result: one row for each limit rule | Also targets for each specialty and doctor, and months for the weights | New tables: Monthly result, Daily target |
| 8 | Alert subscription | Ends. Scenario rules send the alerts | The Teams chat moves to System settings |
| 9 | No table for exclusion codes, rules or teams | New: Exclusion code, Scenario rule, Rule action, Team | Are these new tables a problem? |
| 10 | Action has one specialty | A campaign task can have a list | Decided on 28 Dec: one task holds a list. Action needs a list of specialties: the table Action specialty |
| 11 | "Headroom", "Ceiling", Warning from 95% | Room left, Limit total, Warning from 90% as a setting | Only words and a setting |

Parts 4.1 to 4.3 are changed on 28 Dec to the simple rule form. Prototype v3 and `code/` use the same names.

