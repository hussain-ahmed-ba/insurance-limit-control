# Insurance Limit Control

For Akmal. **DRAFT**, 28 December 2026. All data in this folder is invented.

**Version 1.** A last review of the rule form is still running, so `code/rules.js` and the prototype get a few corrections. Read the guide first, and get the newest version before you use the code.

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
| `pictures/` | Six screens of the prototype |
| `reference/` | The detail. Open a file only when you need it |

| Reference file | Open it when you |
|---|---|
| [MEASURES.md](reference/MEASURES.md) | want to know how one figure is calculated |
| [CALCULATION-FLOW.md](reference/CALCULATION-FLOW.md) | build the loads, the reading and the saving |
| [DATA.md](reference/DATA.md) | create a table or a role |
| [RULES.md](reference/RULES.md) | build the scenario rules |
| [ACTION-FLOW.md](reference/ACTION-FLOW.md) | build the tasks, the messages and the reminders |
| [BUSINESS-RULES.md](reference/BUSINESS-RULES.md) | see a number like RULE-49 and want to read it |

## Please keep

- No real patient, staff or insurer data in this repository. No keys and no passwords.
- Test environment first. Nothing goes live before Hussain and Insurance say yes.
- Is something unclear, or do two files differ? Ask Hussain. Do not guess.
