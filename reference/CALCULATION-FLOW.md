# Calculation flow, pseudocode

Insurance Limit Control. 27 Dec 2026. Status: **DRAFT, not approved.** For Akmal and Hussain.

The order in which the app calculates after a load. Each figure has a card in MEASURES.md. After this flow, ACTION-FLOW.md starts at Part 2.

**Where it runs:** in the page, with `code/engine.js`. Dotcare lines are saved in the app's tables first. The page never calls Dotcare itself, because the access key would be visible in the browser.

**Words**

- A value in { } comes from Settings or from the limit rule.
- **Load** = all lines of this month and of last month. Dotcare sends no line ID, so a load **replaces** these two months. It never adds to them.
- **Line** = one charge of one service.
- **Full day** = a day that is over, in the time of Saudi Arabia.
- **History** = the last {3} full months. It is loaded once, by an Admin. A charge that comes later than last month needs a new history load.

```text
PART A: SAVE THE LINES
WHEN a planned load is due ({3} times a day), or an Admin starts one
  DO get all lines of this month and last month from Dotcare,
     and the number of lines that Dotcare sent
  IF the lines are fewer or more than this number, or a line
     belongs to another month
    DO keep the old lines. Save the load as Failed
    END Failed
  ELSE IF the load is empty, or the patients or the charge of this
     month fall more than {20%} against the old lines of this month
    DO keep the old lines. Save the load as On hold
    IF an Admin accepts the fall, with a note (an empty load
       cannot be accepted, only loaded again)
      DO go on
    ELSE
      END On hold
  ELSE
    DO go on
  DO replace the two months with the new lines
  DO save the load as Complete. This is the last thing that is written
GO TO PART B

PART B: READ THE LINES IN THE PAGE
WHEN a user of Insurance, Management or OPD Coordinators opens the app
  DO find the newest load that is Complete
  REPEAT get the next part of the lines, stop when there is no next part
     (Dataverse gives at most 5,000 rows in one part)
  IF a month has another number of lines than the load that this
     month comes from
    DO show "The data is not complete. Refresh", and the saved
       figures of the last good load
    END Not calculated
  ELSE
    DO go on
  DO take "today" from the time of the load, never from the
     clock of the computer
GO TO PART C

PART C: MAKE EACH LINE READY
REPEAT for each line
  IF the line is cancelled
    DO leave it out, and go to the next line
  ELSE IF it is a room line with a quantity above 1
    DO make one line for each night: the next date each time,
       and an equal part of the amount
  ELSE
    DO keep it as it is
  IF the line has a minus
    DO mark it as a credit. It lowers the charge, but it is no patient,
       no day visited, no visit, no service and no night
  ELSE
    DO go on
  IF the line is not billed
    DO put it in "Not billed yet". It does not count
  ELSE IF the contractor, department or specialty is unknown
    DO put it in "Map source values". It does not count
  ELSE
    DO set its amount = {company share}
    DO find its group:
       department OPD or ER        → OPD and ER, one limit
       inpatient with a package    → Package, no limit
       inpatient one-day case      → One-day case, no limit
       department INP or ICU       → INP or ICU
    GO TO PART D for this line, then come back
REPEAT for each patient and date with a room line
  DO count one night, in the unit of the last room line of that date (by its time).
     The amount of each line stays in the unit of that line
GO TO PART E

PART D: IS THE LINE IN THE LIMIT?
IF its service code is in the exclusion list of its group, the code is
   Approved, and the service date is between its first and last day
  DO mark the line "Not in limit", with the category as the reason
ELSE IF the group is INP or ICU, the category is Medication, and
   the unit price is above {500}
  DO mark the line "Not in limit", reason "Medication above 500"
ELSE
  DO let it count
For the history: an approved code counts on every date of the {3}
months, also before its first or after its last day.

PART E: THE MONTH UNTIL NOW
REPEAT for each group: OPD and ER, INP, ICU
  DO count the different patients, or the nights
  DO add up: eligible charge, not in limit, counted charge
  DO find the limit rule that is valid on this day
  IF there is no rule
    DO show "No limit rule for this day"
  ELSE
    DO calculate limit total, average, used %, room left or loss
    IF patients or nights < {50}
      DO set the status "Not enough data"
    ELSE
      DO set the status from the exact used %: {90}, {100}, {120}
  DO make the row for each day, specialty, doctor, service, diagnosis
     and type. Count the patients again for each row
GO TO PART F

PART F: UNTIL MONTH END
REPEAT for each group with a limit rule. Use full days only
  IF the last full day is one of the first {7} days, and last month
     has data
    DO use one pace: new patients a day and charge a day of last month
  ELSE
    DO make two paces: last {7} days, and since day 1.
       Before day {7} there is only "since day 1"
  REPEAT for each pace
    DO calculate expected patients (whole number), expected charge,
       expected used % and expected status
    DO calculate what is still allowed =
       limit × expected patients − counted charge
    IF it is above 0
      DO show allowed a day, and highest average per new patient.
         New patients = expected patients − patients now
    ELSE
      DO show the smallest loss
  DO take the pace with the higher expected used % as "expected"
  IF patients or nights >= {50}, AND used % or expected used % >= {90%}
    DO mark the group as at risk (no rule uses it now)
  ELSE
    DO mark it as not at risk
  IF it is not day 1
    DO compare the charge of the last full day with "allowed a day"
       of the day before: Met or Missed
  ELSE
    DO show "–"
GO TO PART G

PART G: TARGET TODAY (only OPD and ER)
REPEAT for each of the last {3} full months
  DO count patients and counted charge of the total, each department,
     each specialty in a department, and each doctor in a specialty
DO start with the limit total, and split it in 3 steps:
   OPD and ER, then the specialties in each, then their doctors
REPEAT for each step, and for each row in it
  IF the row has {10} patients or more in the history
    DO normal average = its charge ÷ its patients in the history
  ELSE
    DO use the normal average of the row above, and say so.
       "Against its own normal" is then not known
  DO normal charge = patients this month × normal average
  IF the row has no patient this month (only a credit)
    DO show "–" for its target
  ELSE
    DO go on
  DO weight = normal charge ÷ all normal charges of this step
  DO target today = weight × amount of the row above ÷ patients
  DO plus or minus = counted charge − target today × patients
  IF patients < {10}
    DO show the target without a status
  ELSE IF plus or minus is above 0
    DO show "Above target"
  ELSE
    DO show "Within target"
A specialty in OPD and in ER, or a doctor with two specialties:
add the amounts, and count the patients again.
GO TO PART H

PART H: CAMPAIGNS (only OPD and ER)
REPEAT for each specialty
  DO take from the last {3} full months the patients whose first visit
     of a month in this specialty was on this day of the month or later
  IF they are {10} or more
    DO usual charge = their charge in this specialty ÷ these patients
  ELSE IF the specialty has {10} patients or more in the history
    DO usual charge = its normal average, OPD and ER together
  ELSE
    DO usual charge = not known
  IF it is closed to campaigns, has fewer than {10} patients this
     month, or the usual charge is not known
    DO no change
  ELSE IF the usual charge < {80%} of the limit
    DO advise More
  ELSE IF the usual charge > the limit
    DO advise Fewer
  ELSE
    DO no change
GO TO PART I

PART I: SAVE THE RESULT, ONCE
IF the user is not from Insurance and not an Admin
  DO show the figures. Save nothing
  END Shown
ELSE
  DO read the newest load and the version of the settings again
IF there is a newer load
  DO show "New figures are ready. Refresh"
  END Shown
ELSE IF the settings changed
  DO show "Settings changed. Refresh"
  END Shown
ELSE IF the results of this load are saved, with the settings of now
  END Shown
ELSE IF another user started to save less than 10 minutes ago
  END Shown
ELSE
  DO write "Saving" on the row of this load (table Load run). If the
     row changed since it was read, another user is saving: END Shown
  DO save Daily result, Monthly result and Daily target.
     A row that is there already is written over, never added
  IF one or more days have no saved result
    DO save them too, with the mark "Calculated later"
  ELSE
    DO go on
  DO write "Complete" last. If the page closes before it, the next user
     starts again after 10 minutes
END Saved. The background run makes alerts and tasks: PART J

PART J: ALERTS (from phase 6, only the background run)
It runs also when a page saved the results of this load already.
REPEAT for each alert line of each rule that is on and true
   (ACTION-FLOW.md, Part 2)
  IF the alert is about the account
    DO take the status of the rule, now or expected
  ELSE
    DO take each specialty or doctor that the rule found, with the
       % above its target today
  IF the same alert is there this month for the same one, also from
     another rule, and the status is not worse now
    DO nothing
  ELSE
    DO save one alert, with the figure and the reason of today
GO TO ACTION-FLOW.md, Part 4. After the tasks:
IF there is a new alert, a sent task or a task that waits
  SEND one message to the Insurance Teams chat (ACTION-FLOW.md, Part 6).
     It shows amounts, and doctor names, but no patient IDs
    ON FAIL
      RETRY {1} time. Then mark it "Send failed"
ELSE
  DO send nothing
END Done
```

## What the page does with other roles

| Who opens the app first after a load | What happens |
|---|---|
| Insurance or Admin | The page calculates, shows and saves |
| Management or OPD Coordinator | The page calculates and shows. It saves nothing |
| CRM, Contact Center and the other teams | They see their saved tasks only. The page never reads a line for them |

## If opening the app is slow

The page reads the lines of 4 months. Measure first with a full month of test data. If it is slow, always read the lines of this month and last month, because each load replaces them. For the two oldest months, **Monthly result** already has the normal averages. But the usual charge of an invited patient still needs their lines, because it depends on the day of the month.

## One limit of this way

A page works only when somebody opens it. The figures are fine: they are always calculated on opening. But **alerts, tasks and reminders start only when Insurance or an Admin opens the app after a load.** So the rules (phase 6) need the same `engine.js` and `rules.js` in a background tool, 3 times a day. Akmal chooses the tool.
