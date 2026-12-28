# Code for Insurance Limit Control

Version 3, 28 Dec 2026 (the simple rule form). **DRAFT.** For Akmal. Tested with invented data only. It was never connected to Dataverse or Dotcare.

**In short:** all calculations and all rules are ready in two JavaScript files. You build the tables, the loads, the reading and saving, the messages and the security. Prototype v3 runs the same two files, so what Hussain tests there is what you get.

## 1. The files

| File | What it is | What you do with it |
|---|---|---|
| `engine.js` | All calculations. No screen, no connection | Use it as it is |
| `rules.js` | WHEN this is true, THEN make these tasks or alerts. CHECK of the form, the one message, reminders and state moves | Use it as it is, from phase 6 |
| `first-rows.js` | First rows: 25 settings, 3 limit rules, 11 action types, 10 teams, 14 **example** scenario rules (SR-14 is off). The rules are not approved: Insurance changes them first | Load them once into the tables. After that the tables are used, not this file |
| `tables.csv` | Every table and field | Create the tables from it. The details are in reference/DATA.md |
| `test.js` | The test. Run `node code/test.js` | Run it after every change. It must say that all checks are right |
| `test-lines.csv`, `test-expected.csv` | Small test set: 3 months of history and 2 loads, and the right figures after each | Load them into your test tables. Your screens must show the same figures |

Do not change a calculation in `engine.js` alone. Tell Hussain first. Then change the card in reference/MEASURES.md, the code and the test together, and run `node code/test.js`.

## 2. A code app now, a web resource at the end

Hussain, 28 Dec: the app is a React code app today, and it is delivered as a web resource at the end. The files work in both. Only reading the tables is different. Put this reading in one file, so that only that file changes at the end.

| Kind | How to read more than 5,000 rows |
|---|---|
| Web resource in a model-driven app | `Xrm.WebApi.retrieveMultipleRecords(table, options, maxPageSize)`. A page has at most 5,000 rows. If there are more, the answer has a `nextLink`. Use the part after "?" as the next `options`, and do not encode it again |
| Code app (the link starts with `apps.powerapps.com/play/e/…/app/…`) | `getAll` of the generated service, with `maxPageSize` and `skipToken` |

In both: ask only for the fields you need (`$select`), sort by the key, and **compare the number of lines with `lines_saved` of the load**. Do this for each month: compare it with the count of the load that this month comes from (reference/DATA.md 3.1, field 9a). If they differ, show "The data is not complete. Refresh" and calculate nothing.

Sources: Microsoft Learn, "retrieveMultipleRecords" and "Connect your code app to Dataverse", read on 28 Dec 2026. How `getAll` returns the next `skipToken` was not checked.

## 3. The order

The full steps are in reference/CALCULATION-FLOW.md (parts A to J) and reference/ACTION-FLOW.md.

```text
SERVER, 3 times a day     Dotcare → applyLoad → tables Load run, Visit, Charge line
PAGE, when it opens       read the lines → prepare → totals, summary, rows, forecast, targets → screens
PAGE, once for each load  maySave → save Daily result, Daily target
BACKGROUND, phase 6 and 7 facts → alertsToRaise → runRules → messageRows → save and send. Once a day, first: followUp
```

## 4. How to call it

```js
const E = LimitEngine, S = settings;                 // settings = { top_number: 5, pace_days: 7, … } from the table
const accounts = new Map([['BUPA', 'bupa'], ['BUPA ARAMCO', 'bupa']]);

// 1. One line = Charge line + Visit + Doctor + Service, joined. Give all months together.
const now  = E.prepare(lines, { codes, settings: S, accounts });                       // this month
const past = E.prepare(lines, { codes, settings: S, accounts, anyDate: true }).lines;  // the 3 months for the weights

// 2. One limit group, one month
const rule   = E.limitRule(limitRules, 'OPD', '2027-01-26');
const month  = now.lines.filter(l => l.group === 'OPD' && E.monthOf(l.service_date) === '2027-01');
const result = E.summary(E.totals(month, 'OPD'), rule);     // count, counted, average, limit_total, used_pct, room_left, loss, status

// 3. Targets
const months  = ['2026-10', '2026-11', '2026-12'].flatMap(m => E.monthlyResult(past, m));
const targets = E.targets(month, E.history(months), rule, S);

// 4. Before saving
if (E.maySave(page, newest, savedRun) === 'Save') { /* save the rows, then write "Complete" as the last step */ }
```

```js
// 5. The rules, after each load and after a change by an Admin. Only one run at a time
const ctx = { rules, actions, factsFor: group => factsOf[group], settings: S, today, action_types, teams };
const alerts  = R.alertsToRaise({ ...ctx, raised });   // raised = the alerts of this month
const changes = R.runRules(ctx);                       // Expire, Refresh, Suggest, Send
const rows    = R.messageRows({ alerts, changes, factsFor: ctx.factsFor });   // the one Teams message. No rows = no message

// 6. The form
R.problemOf(rule, { action_types, teams });            // the text of the first problem, or ''
R.checkRule(rule, ctx);  R.tasksOf(rule, ctx);  R.alertsOf(rule, ctx);   // CHECK. Saves nothing
```

A rule is one row of Scenario rule, with its rows of Rule action in `actions`. The names are the ones of reference/DATA.md 4.1 and 4.2. `names` and `specialties` are lists: split the text field of the table.

`test.js` shows each call with invented values. The files have no `export`: import them, then use the global names `LimitEngine` and `LimitRules`.

**Before you call them** (do this in the one file that reads the tables):

- **Only one account and one business unit.** The calculation does not look at them. Give it only the lines, codes and limit rules of Bupa and AHJ.
- **Map the names first.** Change every department and specialty name with the table Map source values. A line with an unknown department or specialty must wait: do not give it to the calculation. The code does not check this.
- **Words, not numbers.** Dataverse gives a Choice as a number, for example 100000001. Change it to the word in `first-rows.js`: "Cancelled", "Approved", "OPD". If you forget it, a cancelled charge counts, and there is no error.
- **Numbers, not text.** The table System setting keeps each value as text. Change "7" to 7.
- **The rules need `E.facts`.** A figure that you do not give is "not known", and a rule with it is never true. Prototype v3 calls `CALC.facts` with all inputs: copy that call.
- **`followUp` runs before `runRules`.** "Remind Insurance" is the exception: send it after `runRules`, only for tasks that still wait. The `month_end` is the last day of the month in which the task was suggested.
- **First rows:** fill in account and business unit.

**Names of the joined line:**

| Name | From |
|---|---|
| `service_date`, `department`, `service_code`, `quantity`, `unit_price`, `net_amount`, `company_share`, `line_status`, `room_class` | Charge line. `room_class` is empty for a line that is not a room |
| `billed` | Charge line. It must be `true` or `false`. If it is missing, the line counts |
| `visit_id`, `patient_id`, `contractor`, `visit_type`, `main_diagnosis`, `package_code` | Visit |
| `doctor`, `specialty` | Doctor of the charge line |
| `service_name`, `category` | Service. The category "Medication" must have exactly this name |

Dates are text, `2027-01-26`, in the time of Saudi Arabia. "Today" is the date of the load, never the clock of the computer. If one patient has ICU and ward lines on one date, put the room lines in the order of their time: the code takes the last one.

## 5. Which function for which figure

In prototype v3 choose **Developer**, then **How?** beside a figure. It shows the equation, the numbers of now, the data it needs and the function. The same cards are in reference/MEASURES.md.

## 6. Not included. You build it

| Part | Note |
|---|---|
| Connection to Dotcare | On the server only. A key in the page would be visible in the browser. The 5 open fields are in reference/DATA.md, part 5. The first one: which field means "done and billed"? |
| Save and replace two months | Save new lines under the new load ID. Switch to them when the load is Complete, then remove the old ones of the same months |
| Security in Dataverse | The page must not be the only lock. A Contact Center or CRM user must not be able to read Charge line, Visit or Daily result at all. Roles: reference/DATA.md, part 7 |
| Email and Teams | One message for each team, without amounts. One message for each run to the Insurance Teams chat, from `messageRows`: it has amounts, but no patient ID and no doctor name. A Teams message holds about 28 KB, so show at most 30 rows and "and n more in the app". Try again {1} time, then mark it |
| Background run | A page works only when somebody opens it. From phase 6 run the same files 3 times a day in the background. PROPOSED: a Power Automate flow that calls one Azure Function with these files (reference/RULES.md, part 7a). You confirm it |
| HR review, medication share, one large service, "nobody acts" | Not now (Hussain, 28 Dec). `engine.js` can already calculate the figures |
| Real exclusion codes | From Pharmacy and Insurance. Codes that start with DEMO are invented |

## 7. Speed

With the page way, the lines of 4 months are read at each opening. Try it first with a full month of test data. If it is slow, read reference/CALCULATION-FLOW.md, "If opening the app is slow". Only the normal averages of the two oldest months can come from a saved table.

## 8. Limits of this version

- INP and ICU: limit, nights, forecast, status and alerts are only for the account. `rows()` gives no average and no nights for a specialty, doctor or service there, because a night belongs to the whole stay. No targets yet.
- One account and one business unit are tested: Bupa, AHJ.
- Decisions 34 to 38 have a proposed answer in the code. If Insurance answers differently, the code changes.
- Tested: 180 checks here, 357 figures calculated a second time in another language, and 441 checks in the prototype. Not tested: real data, many users, speed.
