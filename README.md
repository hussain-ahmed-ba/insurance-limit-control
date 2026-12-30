# Insurance Limit Control

For Akmal. **DRAFT**, 28 December 2026. Patients, doctors, staff and charges in this folder are invented. The limits are working values.

**New, 30 December: version 8 draft. Start with [WHAT-CHANGED.md](WHAT-CHANGED.md).** One page: each rule before and now, a link that shows old and new side by side, six changes for INP and ICU, and [six fixed rules](changes/FIXED-RULES.md) with the numbers that a user may change. The new code is in the branch [version-8-draft](https://github.com/hussain-ahmed-ba/insurance-limit-control/tree/version-8-draft). The main version of the code and the prototype are still version 7.

**Version 7.** Changed since version 6:

- **The exclusion table is simple:** insurer, service code, service name, category, and Yes or No for OPD, ER, INP and ICU. No dates and no approval. The code has 50 characters.
- **The final 26 columns of Dotcare.** Three are new: Unit Price, Entity ID and ID. Every line counts, so there is no check for "billed", and "Not billed yet" is gone. The doctor: visit doctor in OPD and ER, admitted doctor in INP and ICU.
- **The raw table is called Service Line,** the name that you use.
- **Five corrections for the new Drill-down:** part 12 of the guide, after the list of faults.

**Version 6.** Read [reference/COLUMNS.md](reference/COLUMNS.md) first. It has the new ERD, the Dotcare column behind each of our columns, and the formula of every figure with these columns. Three things are different now:

- **No calculated figure is saved.** The page reads the raw rows and calculates. The tables Daily result, Monthly result and Daily target are gone.
- **The tables of today are not touched.** The new version has its own 17 tables.
- **New:** `code/columns.js`, and the monthly trend in the prototype. In the Developer view, each "How?" card shows its columns.

**Version 5.** Changed since version 4: in a scenario rule, a specialty or doctor can be compared with a direct number too, for example an average of SAR 1,300 or more a patient. One new field, `average_from`, in the table Scenario rule. See part 6 of the guide.

**Version 4.** New: [`code/checks.js`](code/checks.js) with all input checks, and the acceptance list in part 15 of the guide. A changed limit of a running rule now starts a new rule from a date, so past days keep their limit. Also new: [the faults of today's app](reference/FAULTS-TODAY.md), and a test of 29 rule scenarios.

**Version 3.** Changed since version 2: [code/README.md](code/README.md) says how to give saved tasks and alerts back to the code, and the tables have the fields for it. The guide is clearer about who makes the tasks: only the background run. The Teams message shows the name of a doctor.

**Version 2.** Changed since version 1: corrections in `code/rules.js` and in the rule form of the prototype, after a review. The most important one: a ticked line without a number can no longer be saved.

This is a change to the app that you already built. Here is what changes, why, and the code that is ready.

## Start here, in this order

| # | Open | You get |
|---|---|---|
| 1 | [GUIDE.md](GUIDE.md) | Everything in one file: business and technical |
| 2 | `prototype/index.html` in Edge or Chrome | The app as it will work. Download the folder first, then open the file. Choose **Developer** at the top: each change has an orange number, and "How?" shows the calculation of a figure |
| 3 | [code/README.md](code/README.md) | How to call the ready code. Run `node code/test.js` |
| 4 | [reference/PLAN.md](reference/PLAN.md) | The phases, and when each one is done |

**First answer the questions in part 13 of the guide.** Phase 1 depends on them.

## What is in the folder

| Folder | What it holds |
|---|---|
| `code/` | The calculations and the rules, tested. The tables as a list. A small test set |
| `prototype/` | One page that runs the same code. It saves and sends nothing |
| `pictures/` | Six screens of the prototype, and the screen of the six fixed rules |
| `changes/` | Six changes for INP and ICU, one file for each, and the six fixed rules |
| `reference/` | The detail. Open a file only when you need it |

| Reference file | Open it when you |
|---|---|
| [COLUMNS.md](reference/COLUMNS.md) | want to know which column a figure reads, and what is saved |
| [MEASURES.md](reference/MEASURES.md) | want to know how one figure is calculated |
| [CALCULATION-FLOW.md](reference/CALCULATION-FLOW.md) | build the loads, the reading and the saving |
| [DATA.md](reference/DATA.md) | create a table or a role |
| [RULES.md](reference/RULES.md) | build the scenario rules |
| [ACTION-FLOW.md](reference/ACTION-FLOW.md) | build the tasks, the messages and the reminders |
| [FAULTS-TODAY.md](reference/FAULTS-TODAY.md) | want to know what is wrong in the app of today, and the likely cause |
| [BUSINESS-RULES.md](reference/BUSINESS-RULES.md) | see a number like RULE-49 and want to read it |

## Please keep

- No real patient or staff data in this repository. No keys and no passwords.
- Test environment first. Nothing goes live before Hussain and Insurance say yes.
- Is something unclear, or do two files differ? Ask Hussain. Do not guess.
