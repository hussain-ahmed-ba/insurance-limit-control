# The app of today: what it has, and its faults

Insurance Limit Control. 28 Dec 2026. Status: **DRAFT**. Only layout, words and calculation. No names, no IDs and no amounts of the app are written here.

## 1. What the app has today, and what happens to it

| Part of today | In "With changes" |
|---|---|
| Limit status: banner, five cards, forecast, charges by specialty, day by day, "All figures and how they are calculated" | Stays, with the new figures. The explanation block becomes the cards in MEASURES.md |
| Drill-down: specialty, doctor, service. Buttons "Add action" and "Put an alert" in each row | Stays, with targets. An alert comes from a rule, not from a row |
| Alerts: Acknowledge, Create action. Opens from the menu and the bell | Stays. Opens from the bell |
| Alert subscriptions: account, unit, group, specialty, doctor, service, Send when | Ends. Scenario rules raise the alerts (RULE-69) |
| Actions: created by hand, added to a list, then sent. Update by hand | Changes: rules suggest or send, Insurance approves many at once |
| Dashboard: a Power BI report in a frame | Small icon at the top. Developed later |
| Patients: patient list with a reference amount, or with the limit a night for INP and ICU | Stays as it is. New: the column "Doctor review" |
| Limit rules, and "Limits in force" | Stays, with Above tolerance and business unit. The lower table becomes the tag "In force" |
| System settings: 5 settings, unmapped values, 6 pages of reference data | Stays. "Loads" replaces Data feed. "Actions and teams" in Scenario rules replaces Action types |
| Activity log | Stays, with more event types |
| Test tools: choose a role, reload | Only for testers. Not in the prototype |

## 2. Faults of the app of today

| # | What was seen | What it means | Who |
|---|---|---|---|
| 1 | **The details are double the summary on 26 Dec.** On 25 Dec they differ by only 0.2%. The page Data feed says that a date was loaded more than once, and that the last copy is used | Probably the summary uses only the last copy, but the details use both. This is the likely cause of C12. Average, Over / under and status of every row are then wrong | Akmal confirms |
| 2 | INP: the summary is higher than the details. ICU: it is lower, by nearly the same amount | Some charges are probably INP in one source and ICU in the other. The new data needs the unit on every charge line | Akmal, Dotcare |
| 3 | The ICU group is ICU + CCU, and their patients are added | A patient in both can count twice | Insurance: which units belong to the ICU limit? |
| 4 | PICU, NICU and a second name for ICU stand as specialties inside INP | The same question: INP limit or ICU limit? | Insurance |
| 5 | "All hospitals" adds the units | A patient in two hospitals counts twice | Insurance |
| 7 | The action type "Stop Scheudliung" (spelled like this) | It can read as "stop care". It is against our rule that nothing delays or refuses care | Hussain |
| 8 | "Decrease CRM Campaigns" is there twice | Two names for one thing | Hussain |
| 9 | "Recovery-plan attendees are left out of the pace" | No document of this project explains it | Hussain or Akmal |
| 10 | The tab says 13 subscriptions, the list has 28 | The tab probably counts only active ones | Ends with the subscriptions |
| 11 | "Last 7 days" of INP and ICU covers fewer days, and the label does not say so | The new app says from which day | Solved in the new app |
| 12 | "Charge a day" since day 1 is worked out backwards from the average | The new app uses charge ÷ days | Solved in the new app |
| 13 | Two names for one specialty, for example "Emergency" and "Emergency Medicine" | The new app maps the names once | Admin |
| 14 | **INP and ICU: the nights of the specialty rows add up to much more than the card** (INP more than two times). One night counts in each specialty that has a charge in the stay | Average and status of these rows are wrong. The new app shows them only for the account (RULE-70) | Solved in the new app |

