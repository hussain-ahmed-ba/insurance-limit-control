# Action flow, pseudocode

Insurance Limit Control. Changed 27 Dec 2026: the load of the app's own data, targets by weight, rules with AND, OR and more than one action, calculation in the page. Changed 28 Dec 2026: the simple rule form, alerts first, one message for each run. The calculation itself is in CALCULATION-FLOW.md. Status: **DRAFT, not approved.**

Written from the rules in BUSINESS-RULES.md. The "Action flow" page of `prototype/index.html` shows this text. The code is `code/rules.js`.

**Words used below**

- A value in { } comes from Settings.
- **Rule** = WHEN, up to three lines that must all be true: the status of the account, a specialty or doctor above its target, few patients. THEN = one or more lines, each a task for a team or an alert.
- **Expected** = at month end, the worse of the two paces.
- **Sending** = a field of each task line: "Without approval" or "With approval". Doctor, HR and follow-up tasks always need approval.
- **Final answer** = Done, Not feasible or Cancelled. Acknowledged and In progress are not final.
- **Target** = the target today of RULE-49.
- **"END No action"** = nothing is stored, only the state of the load.
- **The figures that people see** change only when a load is Complete.
- An action that a user adds by hand starts as Suggested in Part 6. It waits for approval like the others.
- **Alert** = a row in the one message to the Insurance Teams chat. It is no task: no approval, no due date. The same alert comes once a month, and again only when the status is worse (CALCULATION-FLOW.md, Part J).
- **Not built now** (Hussain, 28 Dec): medication share, one large service, a doctor three months in a row with HR, "at risk and nobody acts". Later perhaps as fixed rules in the code.

```text
PART 1: START
WHEN a planned load is due ({3} times a day), an Admin starts
     a load again, day 1 of a month begins, or an Admin changes
     a rule, a limit, a code or a setting
  IF another load is running
    WAIT for the other load, up to {2} hours
      ON TIMEOUT
        DO save the other load as Failed
  ELSE
    DO go on
  IF it is day 1 of a month
    DO move the {3} months for the weights by one.
       No month is deleted
  ELSE
    DO keep the months
  IF a load is due or was started again
    DO get all lines of this month and of last month, and the
       number of lines that Dotcare sent
    IF the load stops, has another number of lines, or is not
       ready after {2} hours
      DO throw away its lines, and keep the last good figures
      RETRY {1} time
      IF it still fails
        DO save the load as Failed, and show "Data is late"
           with the date of the last figures
        SEND a message to the Admin and to Akmal
          ON FAIL
            DO write it in the Activity log
        END No action
      ELSE
        DO go on with the lines
    ELSE
      DO go on with the lines
    IF the load is empty, or the patients or the charge of the
       month fall more than {20%} against the same month of the
       load before
      DO save the load as On hold, and keep the last good figures
      SEND a message to the Admin and to Akmal
        ON FAIL
          DO write it in the Activity log
      WAIT for an Admin, until the next planned load
        ON TIMEOUT
          END No action
      IF the Admin accepts the fall, with a note (an empty load
         can only be loaded again)
        DO go on with the lines
      ELSE
        END No action
    ELSE
      DO go on with the lines
    DO replace the lines of these two months. Never add to them.
       A late charge is in the month of its service date
  ELSE IF the last load is late, Failed or On hold
    DO show "Data is late" and the date of the last figures
    END No action
  ELSE
    DO use the lines that are there
  DO save the load as Complete
  WAIT for the background run, until the next planned load
    ON TIMEOUT
      END No action
  DO calculate the results, the weights and the targets
     (CALCULATION-FLOW.md, Parts B to I). Save them, if no page
     saved them already
  DO go on also when a page saved them: only this run makes
     alerts, tasks and the message. Running twice changes nothing
  IF no limit rule is active
    DO show "No rule"
    END No action
  ELSE IF patients < {50}
    DO show "Not enough data"
    END No action
  ELSE
    DO go on
  GO TO PART 2

PART 2: CHECK THE WHEN PART OF EACH RULE
Only one run at a time. The next run waits for the end of this one
REPEAT for each rule that is on
  REPEAT for each ticked line of WHEN
    IF it is the line Account
      DO compare the status now, or the expected status, with the
         status of the line: the same or worse = true
    ELSE IF it is the line Specialty or doctor
      DO take the chosen names, or all when none is chosen. Only
         those with {10} patients or more, and with a target
      DO keep those that are the percent of the rule or more
         above their target. At 0 percent: every one above it
      IF no name was chosen
        DO keep the {5} with the largest amount above target
      ELSE
        DO keep all chosen names that pass
      DO mark the line as true if at least one is left
    ELSE
      DO mark the line as true if the patients are fewer than the
         percent of the rule, against the same day last month.
         If last month is not known: not true
  IF every ticked line is true
    DO mark the rule as true
  ELSE
    DO note "Not true now"
GO TO PART 3

PART 3: ALERTS FIRST
REPEAT for each alert line of each true rule
  IF the same alert is there this month, with the same status or
     a worse one, also from another rule
    DO nothing
  ELSE
    DO save the alert. It goes into the message of Part 6
GO TO PART 4

PART 4: MAKE THE TASKS
REPEAT for each task line of each true rule
  IF the line is for the ones found
    DO take the specialties or doctors of Part 2
  ELSE IF it is for chosen specialties
    DO take the chosen specialties that have patients this month
  ELSE
    DO take the whole account
  IF it is a campaign action
    DO leave out the specialties that are closed to campaigns
  ELSE
    DO keep all
  IF nobody is left
    DO note "True now, but nobody for the action"
  ELSE IF it is about campaigns or brings new patients
    DO make one task with the list of specialties
  ELSE
    DO make one task for each specialty or doctor, or one for
       the account
  DO write the reason: the result of each line, and the figures
DO put the tasks in this order, so that the order of the rules
   does not matter: with approval first, then the whole account
   (it covers each specialty), then the first due date
GO TO PART 5

PART 5: TAKE BACK WHAT IS NOT NEEDED
REPEAT for each task that is Suggested and came from a rule
  IF at least one of its specialties, doctors or the account is
     not wanted any more by any rule that is on
    DO save it as Expired, with the note "The reason is gone".
       If a part of a list is still wanted, Part 4 makes a new
       task with the right list
  ELSE
    DO write the reason again with the new figures
DO leave every task that was sent. It goes on
GO TO PART 6 for each task of Part 4

PART 6: SEND, OR WAIT FOR APPROVAL
IF the same action to the same team for the same item is
   Suggested or open, or waits for its result check,
   also when another rule asked for it
  END No action
ELSE IF it was Rejected, Not feasible or Cancelled
   in the last {7} days
  END No action
ELSE IF its line says "Without approval", it is not about a
   doctor, HR or follow-ups, not an action that an Admin added,
   AND no opposite action
   for the same item is Suggested or open
  GO TO PART 7, at SEND
ELSE
  DO save it as Suggested
AFTER all rules, once for each run:
IF there is a new alert, a task that was sent, or a new task that
   waits
  SEND one message to the Insurance Teams chat with three parts:
     Alerts, Sent to the teams, Waits for your approval.
     It shows amounts, and doctor names, but no patient IDs
    ON FAIL
      RETRY {1} time
      DO write it in the Activity log
ELSE
  DO send nothing
IF an opposite action for the same item is Suggested
  DO show both together. Neither can be approved until Insurance
     chooses one
ELSE
  DO show it alone
WAIT for Insurance to review, up to {1} working day
  ON TIMEOUT
    SEND a reminder to the Insurance team
      ON FAIL
        DO write it in the Activity log
    WAIT for Insurance to review, until the reason is gone
         or the month ends
      ON TIMEOUT
        END Expired
IF Insurance chooses the opposite action
  DO write the note "The opposite action was chosen"
  END Rejected
ELSE IF Insurance ticks it, alone or with others, and
     confirms once
  GO TO PART 7
ELSE
  END Rejected

PART 7: APPROVE AND SEND
"Select all" leaves out tasks about a doctor, HR or follow-ups,
and tasks with an opposite action. They are ticked one by one
IF another person already decided on the task
  DO leave it out, and tell the user
  END No action
ELSE
  IF its due date is over
    DO count the due days again from today
  ELSE
    DO keep the due date
  SEND one email and one Teams message per team
    ON FAIL
      RETRY {1} time, only the message that failed
      IF it still fails
        DO mark the action "Send failed", so that Insurance
           can send that message again
      ELSE
        DO write it in the Activity log
  DO save it as Open, and show it in the view of the team
  GO TO PART 8

PART 8: FOLLOW UP
DO save "Acknowledged" or "In progress" when the team records it.
   The waits and the reminders below go on
WAIT for a final answer, until {1} day before the due date
  ON TIMEOUT
    SEND a reminder to the owner team
      ON FAIL
        DO write it in the Activity log
    WAIT for a final answer, until {2} days after the due date
      ON TIMEOUT
        DO mark the action "Overdue"
        SEND an escalation to the escalation role
          ON FAIL
            DO write it in the Activity log
        WAIT for a final answer, up to {7} days
          ON TIMEOUT
            DO show it again at the top of the Insurance list
            REPEAT this wait, stop at the final answer
IF the final answer is Done
  GO TO PART 9
ELSE IF the final answer is Not feasible, with a note
  END Not feasible
ELSE
  SEND the cancellation with the note to the team
    ON FAIL
      DO write it in the Activity log
  END Cancelled

PART 9: CHECK THE RESULT
IF the action has no result check
  END Done
ELSE
  DO go on
WAIT for Insurance to open the action again,
     up to {7} days after Done
  ON TIMEOUT
    DO take the expected average at month end that the action is
       meant to change. After the month end: the final average.
       doctor review = that doctor
       specialty review or service mix review = that specialty
       campaigns, follow-ups and other actions = the account
    DO show the account average beside it, for information only
    IF a rule made it, and it is about campaigns
      DO show new patients a day in each specialty of the task,
         before and after, for information only
    ELSE
      DO show no patient numbers
    IF the average is lower than before the action
      END Done, Improved
    ELSE
      END Done, No improvement
DO ask Insurance for a new due date, and save it as Open at once
SEND the new due date to the owner team
  ON FAIL
    DO write it in the Activity log
GO TO PART 8
```
