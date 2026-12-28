# Scenario rules: the whole solution

28 December 2026. Version 0.2. **DRAFT.** The form, the check and the message are built in the prototype, with invented data. The real app is not built. The example rules, their percentages, teams and actions are not approved. The limit of 1,000 and "Insurer A" are examples.

**New in 0.2:** alerts are made before tasks. One message for each run, with alerts, sent tasks and tasks that wait. One campaign task holds a list of specialties. Two rules with and without approval: the task waits, in both orders (tested). "Keep" is taken out. The key has no load number. Four old rules are not built now. How the rules run in the background: part 7a.

**Labels:** **[D]** = decided. **[P]** = proposed, nobody confirmed it yet. **[O]** = open question. A number in { } is a setting that an Admin can change.

## 1. What it is for

An insurer pays a hospital up to a limit for each patient, as an **average of the month**. Example: limit 1,000, 400 patients. The month may cost 400,000. Above that is a loss.

The app calculates the figures 3 times a day. Today a person must find the problem and write a task by hand. The **scenario rules** do this: WHEN something is true, THEN make tasks for teams, or send an alert. An Admin sets them up without a developer. No AI is used [D].

**Limits of this part**
- Care always comes first: "Clinically necessary care is never delayed or reduced for financial reasons. Doctor-level figures are review triggers, not caps." This text shows on the screens [D]. No rule can block a booking, a visit or a service. A task only asks a team to do something.
- Not in this file: how the figures are calculated, how the charges are loaded, how the target is split.

**Words**

| Word | Meaning |
|---|---|
| Account | The insurer in one hospital, for one limit group |
| Limit group | OPD and ER together (limit for a patient), INP (limit for a night), ICU (limit for a night) |
| Used % | Average ÷ limit |
| Status | Within limit. Warning from {90%}. Over limit from {100%}. Above tolerance from {120%}. The exact figure decides, not the rounded one |
| Now, Expected | The status today, and the status expected at month end. Expected uses the worse of two forecasts |
| Target | The part of the limit for one specialty or doctor, for each patient. The app calculates it. Only for OPD and ER |
| Above target % | (Average ÷ target − 1) × 100 |
| Task | Work for one team, with a due date. The table is called Action |
| Alert | A row in the message to the Insurance Teams chat. No due date, no approval |
| The message | One Teams message for each run of the rules, with everything that is new [D] |

## 2. The form

The Admin fills three parts. Settings > Scenario rules > New rule.

**1. WHEN.** Three lines. The Admin ticks one, two or three. **Every ticked line must be true** [D].

| Line | Sentence in the form | Choices |
|---|---|---|
| Account | Insurer A is at [Over limit] or worse, [Now] | Warning, Over limit, Above tolerance. Now, or Expected at month end [D] |
| Specialty or doctor | [Specialty] Any of [Cardiology, Orthopedics] is above its target by [30] % or more | Specialty or Doctor [D]. One or more names, or "any". A number from 0. Zero means "above its target" |
| Few patients | Insurer A has fewer than [90] % of the patients of the same day last month | A number from 1 to 100 [D] |

"This OR that" = two rules [P]. INP and ICU show only the first line, because they have no targets [P].

**2. THEN.** One or more lines. Each line is a task or an alert [D].

| Field | Task | Alert |
|---|---|---|
| Action | From the list of actions. Only those that fit the limit group and the "For" [P] | Send an alert |
| For | The ones found by WHEN, chosen specialties, or the whole account | The ones found, or the whole account |
| Team | One team. Two teams = two lines | Insurance Teams chat |
| Due in | Days, at least 1 | – |
| Sending | **With approval**, or **Without approval**. The mark on the line decides [D] | Always without approval [D] |

**Always with approval, the Admin cannot change it:** tasks about a doctor, HR tasks, and "Offer another date for non-urgent follow-ups" [D].

**3. CHECK.** Before saving, the form shows with the latest figures: is the rule true now, who is found, who is left out and why, which tasks and alerts it makes, and which go out at once [D].

**Buttons:** Cancel. Save, keep it off. Save and switch on.

**The form does not save when** [P]: no line is ticked. There is no THEN line. A number, name or team is missing. The action does not fit the limit group. The same action, team and "For" is there twice. Another Admin saved the rule in the meantime.

## 3. When is a line true?

| Line | Not true | True |
|---|---|---|
| Account: Over limit or worse | 99.996% (the screen shows 100.00%) | 100% exactly |
| Account: Warning or worse | 89.9% | 90% exactly |
| Above target by 30% or more | 29.9% | 30% exactly |
| Above target by 0% | Exactly on the target | Anything above |
| Fewer than 90% of the patients | 90% exactly | 89.9% |

- A specialty or doctor with fewer than {10} patients this month is not looked at.
- A figure that is not known is **not true**. Example: there is no data for last month.
- "Any of": one is enough. **Only those that pass** are "the ones found".
- With "any" the app takes the {5} with the largest amount above target. **Names that the Admin chose are never cut** [P].

**No rule runs when:** the account has fewer than {50} patients or nights, there is no limit rule for the day, or the data is late, failed or on hold.

## 4. Who decides about sending?

The first row that fits wins.

| # | Case | Result |
|---|---|---|
| 1 | The same task is open, waits for approval, or waits for its result check | No new task |
| 2 | The same task was rejected, not feasible or cancelled less than {7} days ago | No new task |
| 3 | The task is about a doctor, HR or follow-ups | Waits for approval [D] |
| 4 | An opposite task (more and fewer campaigns for the same specialty) waits or is open | Both that are not sent yet wait. Insurance chooses one [P] |
| 5 | Two rules ask for the same task, and one line says "With approval" | One task. It waits for approval, whatever the order of the rules [P] |
| 6 | The line says "With approval" | Waits for approval [D] |
| 7 | The line says "Without approval" | Sent at once [D] |

**The same task** = same action, team, limit group and specialty, doctor or account. The rule does not matter. An open task for the whole account covers each specialty.

## 5. The flow

```mermaid
flowchart TD
  S01([New figures, or an Admin changed a rule, limit or code]) --> S02{App: figures good and enough patients?}
  S02 -->|No| S03([End: nothing changes, the screen says why])
  S02 -->|Yes| S04[App: check WHEN of each rule that is On]
  S04 --> S05{App: rule true?}
  S05 -->|No| S06[App: its waiting tasks become Expired]
  S06 --> S07([End: sent tasks go on])
  S05 -->|Yes| S08{App: task or alert?}
  S08 -->|Alert, first| S09{App: new, or worse than before this month?}
  S09 -->|No| S10([End: no alert])
  S09 -->|Yes| S11[App: save the alert for the message of this run]
  S11 --> S23
  S23([One message to the Insurance chat: alerts, sent, waiting])
  S08 -->|Task| S12{App: table of part 4}
  S12 -->|Already there| S13([End: no second task])
  S12 -->|Needs approval| S14[Insurance: approve or reject]
  S14 -.->|listed in| S23
  S14 -->|Reject| S15([End: Rejected])
  S14 -->|Time over: month ends| S16([End: Expired])
  S14 -->|Approve| S17[App: send to the team]
  S12 -->|Without approval| S17
  S17 -.->|listed in| S23
  S17 --> S18[Team: work and answer]
  S18 -->|Time over| S19[App: remind the team, then tell the manager]
  S19 --> S18
  S18 -->|Not feasible| S20([End: Not feasible])
  S18 -->|Done| S21[App: after 7 days compare the average]
  S21 --> S22([End: Improved, or No improvement])
```

```text
PART A: RUN THE RULES
WHEN a load is Complete, or an Admin changes a rule, a limit,
     an exclusion code or a setting
  IF the data is late, failed or on hold, no limit rule is valid,
     or the account has fewer than {50} patients or nights
    DO change nothing, and show the reason on the screen
    END No run
  ELSE IF a run is still busy
    WAIT for its end, up to {10} minutes, then start
      ON TIMEOUT
        DO write it in the Activity log, and tell the Admin
        END No run
  ELSE
    REPEAT for each rule that is On, until the last one
      DO check each ticked line (part 3)
      IF every ticked line is true
        DO keep the ones found
      ELSE
        DO note "Not true now"
    DO make the list of all tasks and alerts that the true rules
       want. The same task from two rules is there once
    DO make the alerts first (PART D, without the message)
  GO TO PART B, then PART C for each new task, then the message
     of PART D

PART B: TASKS THAT STILL WAIT FOR APPROVAL
REPEAT for each task in state Suggested that a rule made
  IF it is still in the list
    DO write its reason again with the new figures
  ELSE
    DO save it as Expired, "The reason is gone"
DO leave every task that was sent. It goes on
GO TO PART C

PART C: A NEW TASK
IF row 1 or 2 of part 4 fits
  END No new task
ELSE IF row 3, 4, 5 or 6 of part 4 fits
  DO save it as Suggested
  WAIT for Insurance, up to {1} working day
    ON TIMEOUT
      SEND a reminder to Insurance
        ON FAIL
          DO write it in the Activity log
      WAIT for Insurance, until the reason is gone or the
           month ends
        ON TIMEOUT
          END Expired
  IF another person already decided
    DO tell the user
    END No change
  ELSE IF Insurance rejects it, with a note
    END Rejected
  ELSE
    DO approve it. An opposite task becomes Rejected
    GO TO PART E
ELSE
  GO TO PART E

PART D: ALERTS
REPEAT for each alert of the list
  IF the same alert was already made for the same item this month,
     also by another rule, and the status is not worse now
    DO nothing
  ELSE
    DO save the alert
IF there is a new alert, a task that was sent, or a new task that
   waits
  SEND one message to the Insurance chat with three parts: Alerts,
     Sent to the teams, Waits for your approval. At most 30 rows,
     then "and n more in the app"
    ON FAIL
      RETRY {1} time
      IF it still fails
        DO mark it "Send failed". The alerts stay behind the bell
      ELSE
        DO write it in the Activity log
ELSE
  END No message
END Run finished

PART E: SEND AND FOLLOW UP
SEND one email and one Teams message to the team, with all its
     new tasks of this run
  ON FAIL
    RETRY {1} time, only the message that failed
    IF it still fails
      DO mark the task "Send failed". Insurance can send again
    ELSE
      DO write it in the Activity log
DO save the task as Open, with the average of now
WAIT for Done or Not feasible, until {1} day before the due date
  ON TIMEOUT
    SEND a reminder to the team
      ON FAIL
        DO write it in the Activity log
    WAIT for Done or Not feasible, until {2} days after the
         due date
      ON TIMEOUT
        SEND a message to the manager of the team
          ON FAIL
            DO write it in the Activity log
        DO show it at the top of the Insurance list every {7}
           days, until it is answered or cancelled
IF Insurance cancels it, with a note
  SEND the cancellation to the team
    ON FAIL
      DO write it in the Activity log
  END Cancelled
ELSE IF the answer is Not feasible, with a note
  END Not feasible
ELSE
  DO save it as Done
WAIT for Insurance to open it again, up to {7} days
  ON TIMEOUT
    IF the expected average at month end is lower than before
      END Done, Improved
    ELSE
      END Done, No improvement
DO ask Insurance for a new due date
GO TO PART E. The team gets the new due date
```

**The result check looks at what the task should change:** a doctor task at that doctor, a specialty review at that specialty, all others at the account.

**Messages.** To a team: no amounts, no patient IDs. To the Insurance chat: patients, charge, average, limit or target, but no patient ID. A doctor has no name there, only "a doctor, see the app". So only people who may see amounts can be in this chat [O].

## 6. States

**Rule**

| From | What happens | To | Who |
|---|---|---|---|
| Start | Save, keep it off | Off | Admin |
| Start | Save and switch on. The rules run at once | On | Admin |
| Off | Switch on. The rules run at once | On | Admin |
| On | Switch off. Its waiting tasks become Expired. Sent tasks go on | Off | Admin |
| On or Off | Edit. The old and new values go to the Activity log | Same | Admin |

A rule is never deleted, because tasks point to it. A wrong rule is switched off [P]. When a task did not help, the user switches the rule off [D].

**Task**

| From | What happens | To | Who |
|---|---|---|---|
| Start | Needs approval | Suggested | App |
| Start | Without approval | Open | App |
| Suggested | Approve | Open | Insurance |
| Suggested | Reject, with a note | Rejected, end | Insurance |
| Suggested | The reason is gone, the rule is off, or the month ended | Expired, end | App |
| Open | The team saw it, or started | Acknowledged, In progress | Team |
| Open, Acknowledged, In progress | Finished | Done | Team |
| Open, Acknowledged, In progress | Cannot be done, with a note | Not feasible, end | Team |
| Open, Acknowledged, In progress | Not needed any more, with a note | Cancelled, end | Insurance |
| Done | Open again before the result check | Open | Insurance |
| Done | {7} days later | Done with a result, end | App |

"Late" and "Send failed" are marks on a task, not states.

**Alert:** New, then Acknowledged by a user of Insurance. An alert is never deleted.

**Who may do what**

| Role | Rules | Tasks |
|---|---|---|
| Admin | Create, read, edit, switch | Like Insurance |
| Insurance | Read | Approve, reject, cancel, open again |
| Management | Read | Read |
| Team | Nothing | Only its own sent tasks, without amounts: answer |

## 7. Known risks

| # | Risk | What the app does |
|---|---|---|
| 1 | **The figure is too high until the chemotherapy codes are approved.** Chemotherapy is not in the limit. 100 patients, 108,000, and 12,000 of it is chemotherapy: the app shows 108%, Over limit. Right is 96%, Warning | "Without approval" still sends at once, because the owner decided that the mark decides [D]. A note "Chemotherapy not yet excluded" in CHECK and in the reason is [P], not built |
| 2 | **More patients for an expensive specialty add loss.** A new patient there costs 1,400, the limit is 1,000 | The reason of the task says what a new patient usually costs. A warning in CHECK is [P], not built |
| 3 | **A rule is On, but can do nothing:** its team is off, or a chosen name is not there any more | CHECK says who is left out. A mark "Cannot work" in the list is [P], not built |
| 4 | **Nobody opens the app.** A web page works only when it is open | The rules run in the background, part 7a [P] |
| 5 | **Two runs at the same time** | Only one run at a time. Each task has a key: action, team, limit group and the names in A to Z order. The database refuses the same key twice for a task that is open or waits [P] |
| 6 | A campaign that starts in the last days of a month helps too late | Nothing. Small harm |

## 7a. What runs the rules [P]

The owner decided: after each data refresh, a Power Automate flow checks the rules and sends one message to the Teams chat [D]. **How** is proposed here, and the developer confirms it.

| # | Step | Tool |
|---|---|---|
| 1 | A load is Complete, or an Admin saved a rule, a limit or a code | Dataverse starts the flow |
| 2 | The flow calls one Azure Function. Only one run at a time | Power Automate |
| 3 | The Function reads the charge lines, settings, rules and open tasks. It runs `engine.js` and `rules.js`: figures, alerts, tasks | Azure Function, with the same two files as the page |
| 4 | It saves alerts and tasks, and gives back the rows of the messages | Azure Function |
| 5 | The flow sends one message to each team, and one to the Insurance chat | Power Automate |
| 6 | {2} hours after each planned load: no load came? Then the flow tells the Admin | Power Automate |

**Why not only Power Automate?** It cannot run our code files. Writing the calculation again inside the flow gives two versions that can differ.

**Developer, please confirm:** an Azure subscription and the Premium licence. Which tool loads the data. That one run ends in less than 120 seconds. Who owns the flow. That a flow may post in the Teams chat.

If there is no Azure subscription: a Dataverse plug-in can do it, but then the calculation must be written again in another language, and tested against the same figures.

## 8. Tables

It uses the data model that the owner and the developer agreed on 17 December (16 tables). The owner confirms it again on 29 December.

**What is new:** 3 tables. **What ends:** Alert subscription, because rules send the alerts [D].

```mermaid
erDiagram
  LIMIT_RULE ||--o{ ACTION : "taken on"
  ACCOUNT ||--o{ SCENARIO_RULE : "has"
  BUSINESS_UNIT ||--o{ SCENARIO_RULE : "at"
  SCENARIO_RULE ||--|{ RULE_ACTION : "has 1 or more"
  ACTION_TYPE |o--o{ RULE_ACTION : "what"
  TEAM |o--o{ RULE_ACTION : "who"
  RULE_ACTION |o--o{ ACTION : "makes"
  RULE_ACTION |o--o{ ALERT : "sends"
  ACTION_TYPE ||--o{ ACTION : "of type"
  TEAM ||--o{ ACTION : "works on"
  SPECIALTY |o--o{ ACTION : "about"
  DOCTOR |o--o{ ACTION : "about"
  SCENARIO_RULE {
    text rule_id PK
    text name
    choice limit_group
    yesno on
  }
  RULE_ACTION {
    text rule_action_id PK
    text rule_id FK
    choice kind
    choice for_whom
    choice sending
  }
  TEAM {
    text team_id PK
    text name
    text address
    text manager
    yesno active
  }
```

**Scenario rule (new).** An empty field = the line is not ticked.

| Field | Type | Must be filled | Example |
|---|---|---|---|
| Rule ID | Text, key | Yes | SR-01 |
| Name | Text | Yes | Over limit: move campaigns |
| Account, Business unit | Links | Yes | Insurer A, Hospital 1 |
| Limit group | OPD and ER, INP, ICU | Yes | OPD and ER |
| Account status | Warning, Over limit, Above tolerance | No | Over limit |
| Status of | Now, Expected | With Account status | Now |
| Look at | Specialty, Doctor | No | Specialty |
| Names | Dotcare codes. Empty = any | No | CARD, ORTH |
| Above target by % | Number, 0 or more | With Look at | 30 |
| Patients below % | Number, 1 to 100 | No | – |
| On | Yes or no | Yes | Yes |

**Rule action (new).** One row for each THEN line.

| Field | Type | Must be filled | Example |
|---|---|---|---|
| Rule action ID | Text, key | Yes | SR-01-1 |
| Rule | Link | Yes | SR-01 |
| Kind | Task, Alert | Yes | Task |
| Action type | Link | Task | Increase campaign volume |
| For | The ones found, Chosen specialties, Whole account | Yes | Chosen specialties |
| Specialties | Dotcare codes | With Chosen specialties | DERM |
| Team | Link | Task | Networking |
| Due in days | Number, 1 or more | Task | 2 |
| Sending | With approval, Without approval | Task | Without approval |
| Ended | Yes or no. A removed line stays, if a task points to it | Yes | No |

**Team (new).** Name, email or Teams address, manager, active. Today the owner team is only a word in Action type.

**Existing tables, new fields**

| Table | New field | Why |
|---|---|---|
| Action type | Limit groups that it fits. Always with approval: yes or no. Text for the team | Part 2 |
| Action | Rule action (link). Team (link). Reason. Key. Note. Sent on. Send failed. State values of part 6. Result | Parts 4 to 6 |
| Alert | Rule action (link), in place of the subscription. Specialty or doctor. Send failed. New event values: Above tolerance, Expected above tolerance, Above target | Part 5, D |
| System settings | Insurance Teams chat, and each number in { } | Parts 3 to 5 |

**One campaign task holds a list of specialties** [D]. "More campaigns" for 3 specialties = 1 task, and the team answers once. The agreed table Action has one link to a specialty, so it needs a small table Action specialty. All other tasks are for one specialty, one doctor or the account.

## 9. Scenarios

**Figures for all scenarios.** Limit 1,000. 400 patients. Limit total 400,000. Counted charge 455,400. Used 113.9% (exactly 113.85%), so Over limit. Expected 115%. Patients: 80% of the same day last month.

| Specialty | Patients | Target | Average | Above target |
|---|---|---|---|---|
| Cardiology | 40 | 1,500 | 2,250 | +50% |
| Orthopedics | 80 | 1,400 | 1,680 | +20% |
| General Medicine | 180 | 900 | 950 | +5.6% |
| Dermatology | 100 | 600 | 540 | −10% |
| Eye | 10 | 600 | 600 | 0% |

A few patients visit two specialties, so the rows have 410 patients. Doctors of Cardiology: Dr A, 20 patients, +68.8%. Dr B, 20 patients, +28.6%.

**Rule A,** used in most rows: WHEN Insurer A is Over limit or worse, Now, AND any of Cardiology, Orthopedics is 30% or more above target. THEN (1) Increase campaign volume, Dermatology, Networking, 2 days, without approval. (2) Review specialty charge, the ones found, OPD Coordinators, 3 days, with approval. (3) Alert, whole account.

**Test** = run on the code with these figures. **Prototype** = tried in the prototype with its own figures. **Read** = only thought through, not run.

| # | Scenario | Expected | Proof |
|---|---|---|---|
| S01 | Rule A with the figures above | Task 1 is sent. Task 2 for Cardiology waits. 1 alert: Over limit. Orthopedics is left out (20%) | Test |
| S02 | Used 99.996%, then 100% | Not Over limit, then Over limit | Test |
| S03 | Cardiology 29.9% above, then 30% | Not true, then true | Test |
| S04 | Next load, same figures | Nothing new | Test |
| S05 | Next load, Cardiology only 10% above | The waiting review becomes Expired. The sent campaign task goes on | Test |
| S06 | Orthopedics 35% above too | 2 reviews, still 1 campaign task | Test |
| S07 | Rule: any specialty, 0%. Review for the ones found | 3 reviews: Cardiology, Orthopedics, General Medicine. Not Eye, it is exactly on target | Test |
| S08 | Cardiology has 9 patients, then 10 | Not looked at, then true | Test |
| S09 | The account has 49 patients, then 50 | No rule runs, then 2 tasks | Test |
| S10 | Used 94% now, 104% expected. Rule: Over limit or worse | With "Now" not true. With "Expected" true | Test |
| S11 | Used 87%. An Admin changes Warning from 90% to 85% | "Warning or worse" becomes true. No rule was edited | Test |
| S12 | Patients 89.9%, 90%, not known. Rule: fewer than 90% | True, not true, not true | Test |
| S13 | Rule about doctors, 30%, marked "Without approval" | A review for Dr A waits for approval anyway. Not Dr B | Test |
| S14 | Alert about a doctor | The message has no name | Test |
| S15 | Two rules ask for the same task | One task | Test |
| S16 | Same, but one line says "With approval" | One task. It waits, in both orders of the rules | Test |
| S17 | One rule wants more campaigns for Dermatology, another one fewer | Both wait. Approve one, and the other becomes Rejected | Test, but only that both wait |
| S18 | The review was rejected 6 days ago, then 7 days ago | No task, then a new one | Test |
| S19 | The task is Done, but the result check is not finished | No new task. After "Improved", if the rule is still true: a new one | Test |
| S20 | "No improvement", and the rule is still true | The same task again, sent as its line is marked. The user can switch the rule off [D] | Test |
| S21 | Used 91%, 113.85%, 95%, 104%, 121% in one month. Rule: alert at Warning or worse | 3 alerts: Warning, Over limit, Above tolerance | Test |
| S22 | Rule A is switched off | The waiting review becomes Expired. The sent task goes on | Test |
| S23 | The data is late | Nothing starts, nothing expires | Test |
| S24 | Rule A is edited: 30% becomes 60% | As S05: the waiting review becomes Expired | Prototype |
| S25 | The team Networking is off | No campaign task. The review is still made | Test |
| S26 | Dermatology has no patients this month | No campaign task. CHECK says so | Test |
| S27 | The month ends, a review still waits | Expired. A sent task goes on | Test |
| S28 | INP is Over limit | Only the account line can be used. An alert is sent. Campaigns cannot be chosen | Prototype |
| S29 | Two people approve the same task | One wins. The other one reads "Already approved" | Prototype |
| S30 | Two Admins edit the same rule | The second save is refused, with the reason | Read |
| S31 | A task is due on 28 January | Reminder on 27 January. Manager on 30 January | Test |
| S32 | Chemotherapy is not excluded yet: 108% in place of 96% | Rule A is true too early. Task 1 is sent, because the mark decides | Test of the status |
| S33 | The email fails, the Teams message arrives | Only the email is tried again. Then "Send failed". The task stays Open | Read |
| S34 | "Save and switch on" while the rule is true | The CHECK part said what goes out. It goes out at once | Prototype |
| S35 | Two runs at the same time | The second one waits. Each task is there once | Read |
| S36 | One run makes 2 alerts, 3 sent tasks and 11 that wait | One message with three parts, not 16 messages | Prototype |
| S37 | A run finds nothing new | No message | Prototype |

## 10. Open questions

| # | Question | A | B | Recommended | Who |
|---|---|---|---|---|---|
| 1 | Who is in the Insurance chat today? The message shows amounts | Only people who may see amounts | Others too. Then the message shows no amounts | **A.** The message is more useful with amounts | Owner |
| 2 | What runs the rules in the background? | Power Automate and one Azure Function | A Dataverse plug-in | **A.** The same code files run in both places | Developer |
| 3 | Where are the chosen names saved? | As Dotcare codes in one field | As links in an extra table | **A.** The model already links by code | Developer |
| 4 | An approved task: when does the Insurance chat hear about it? | With the next collective message | Not at all, Insurance approved it itself | **B.** The person who approves knows it | Owner |

**Closed on 28 Dec by the owner:** no logic for tasks that did not help. One task with a list for campaigns. The four old rules (medication share, one large service, doctor three months in a row, nobody acts) are not built now.
