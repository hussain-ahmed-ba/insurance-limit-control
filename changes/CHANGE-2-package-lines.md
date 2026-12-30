# Change 2: Find a package line by classification or by the package code list
Insurance Limit Control. 30 Dec 2026. **PROPOSED. Not in version 7 on GitHub.** Only INP and ICU. Part of five changes: read and build them in this order: 1, 5, 2, 3, 4.

**When:** start only after Hussain says "go". Change 1 can go to users alone. Changes 5, 2, 3 and 4 go to users **together**, and only after Hussain writes that the claims head confirmed them. If the claims head says no to a rule, you get a new version of the file.

## In one minute
- **Wrong now:** version 7 finds a package with the column Service Package ID. This column is empty on every inpatient line. So no package is found, and the price of the package counts in the INP or ICU limit.
- **Must happen:** a line is a package line when its Product Classification is "Packages", or when its Product Code is in a list of package codes. Package lines have no limit. They show on Limit status, INP, in the table "Outside the daily rate". The calculation card is "Packages and one-day cases".
- **Why two ways:** some package lines have an empty Product Classification. Only the list can find them.
- **Example:** PK-Surgery B costs 7,000, its classification is empty and its code is DEMO-P02. Today the 7,000 counts in INP. With DEMO-P02 in the list, it is a package.

## The rule
An **inpatient** line is a package line when **one or both** are true:
1. Product Classification = "Packages". The word is a new System setting, `package_category`.
2. Product Code is in the **package code list**: a row in the table "Map source values" with kind "Package code" and Counts for "Package".

- Compare the whole text. Capital letters and spaces at the two ends make no difference.
- The calculation reads codes, never words in a name. "PK-" is used only once, by a person, to fill the list the first time.
- Service Package ID is not used any more. OPD and ER do not change: an OPD package still counts there.
- This change moves only the package line itself. The other lines of the visit: CHANGE-3-package-visits.md.

## Columns
| Column in Dataverse | Our name | Used for |
|---|---|---|
| Visit Classification (`ilc_visitclassification`, checked) | `visit_class` | Only inpatient lines |
| Product Code (`ilc_productcode`, checked) | `service_code` | Look up in the package code list. Always a text: "0012" is not 12 |
| Product Classification (**check the logical name**) | `category` | Equal to the setting `package_category` |
| Service Name (**check the logical name**) | `service_name` | Only for the first list and the monthly look. Not in the calculation |
| Visit ID (**check the logical name**) | `visit_id` | One visit = one case in the card |
| Service Package ID (**check the logical name**) | `package_id` | Saved only. No figure uses it |
| Map source values: Source value, Kind, Counts for (**check the logical names**) | `source_value`, `kind`, `maps_to` | The package code list |

## Steps
**A. One time: make the list** (the developer, in Dataverse)
1. Add the new option **Package code** to the choice field Kind of "Map source values".
2. Take all inpatient lines, all months, whose Service Name starts with "PK-". Read all pages: Dataverse gives 5,000 rows at a time.
3. Keep each Product Code once. Take also the codes of lines that have a classification: another line with the same code can have an empty one.
4. Remove empty codes. If a code also has lines with a name without "PK-", ask Hussain. **The code of Accommodation must never be in the list.**
5. Add one row for each code: Kind = Package code, Source value = the code, Counts for = Package.
6. Check: count the inpatient lines whose name starts with "PK-", but which are no package line by the rule above. The number must be 0.

**B. Later: an Admin keeps the list:** add a row, or remove it. Prototype v3 has no screen for this table: see "Still open". The change counts for **all months** at the next opening of the page, because the list has no dates. Raise `settings_version` by 1, as for an exclusion code.

**C. In the calculation, for each line**
```text
IF the line is not inpatient                                → no package line
IF Product Classification = package_category (not empty)    → package line
IF Product Code is in the package code list                 → package line
OTHERWISE                                                   → no package line
```
A package line goes to the group PKG: no limit and no night. The engine does this already (`groupOf`).

## Example
The shared example, INP limit 5,000. **Before** = version 7 with Changes 1 and 5. **After** = the same, plus only this change. Both are from a real run with invented lines.

| INP counted charge | Before | After | Why |
|---|---|---|---|
| V1 normal stay | 4,150 | 4,150 | No package |
| V2 package + one extra night | 10,500 | 1,500 | PK-Surgery A 9,000 has the classification Packages |
| V3 package without classification | 7,300 | 300 | PK-Surgery B 7,000: DEMO-P02 is in the list. Laboratory 300 waits for Change 3 |
| V4 one-day case | 3,000 | 3,000 | Waits for Change 4 |
| **INP counted** | **24,950** | **8,950** | 16,000 less |
| INP nights | 3 | 3 | Same |
| INP average a night, used % | 8,316.67, 166.3% | 2,983.33, 59.7% | 8,950 / 3 |
| Packages | 0 cases, 0 | 2 cases, 16,000 | 9,000 + 7,000 |
| ICU, and all lines together | 10,000 and 34,950 | 10,000 and 34,950 | Nothing is lost |

After all five changes: INP 3 nights, 5,650, average 1,883.33, used 37.7%. Packages: 2 cases, 16,300. One-day cases: 1 case, 3,000.

**Never release this change without Change 5.** The package amount leaves INP, but its room lines with 0 would still add nights. In the example Used % would be 29.8% in place of 59.7%. This can hide a loss.

## What to change in the code
`engine.js` needs nothing for this change.

| File | Function | Change |
|---|---|---|
| `code/columns.js` | `toLine` | Find the package line. `settings` is the third input since Change 1 |
| `code/columns.js` | `COLUMNS` | `package_id`: the use becomes "Saved only. No figure uses it" |
| `code/first-rows.js` | `settings` | New row `package_category` |
| `code/checks.js` | `problemOfSetting` | Accept `package_category`, but never empty. Without this the screen says "This setting is not known." |

```js
// columns.js, toLine. Before (version 7)
package_code: inpatient ? String(row.package_id) : '',

// After. The first line stands above "return {". "same" and "settings" come from Change 1
const pack = inpatient && (same(settings.package_category) && same(row.category) === same(settings.package_category) || map.some(m => m.kind === 'Package code' && same(m.source_value) === same(row.service_code) && same(m.maps_to) === 'PACKAGE'));
package_code: pack ? row.service_code || 'No code' : '',

// first-rows.js, settings: new row
['package_category', 'Product Classification of a package', 'text', 'Packages'],

// checks.js, problemOfSetting: new line above the last "return"
if (key === 'package_category') return tidy(value) ? '' : `${name} must not be empty.`;
```
Do not shorten the first line. Without the check of the empty setting, every line without a classification becomes a package. Without `'No code'`, a package with an empty Product Code counts in INP.

| Also change, later | What |
|---|---|
| Table | "Map source values", Kind: add "Package code" (`code/tables.csv`, DATA.md). The table is then marked "Changes", not "Same". Dataverse gives a choice as a number: change it to the word "Package code" before `toLine`, or the list finds nothing. For this kind, an empty "Counts for" means: the row is not used. No line waits |
| Setting | One more System setting (the number of settings in DATA.md, GUIDE.md, README.md) |
| Prototype | Settings > System settings: show the new setting. Note 35 "Packages and one-day cases" |
| Card | "Packages and one-day cases" (MEASURES.md, COLUMNS.md): it reads category, service_code and the package code list, not package_id. README.md: the row `package_code` |
| Test | `code/test.js`, "a package only in INP and ICU" uses Service Package ID. Replace it with the table below |
| Text | GUIDE.md, part 12, says that package stays cannot work without Service Package ID. **This is no longer right: do not wait for this column.** Also DATA.md, row `package_id`, and `tables.csv`, row Package ID |

## Special cases
| Case | Result | Why |
|---|---|---|
| Same code, once with and once without classification | Both are package lines | The list finds the empty one |
| Classification "Packages", no "PK-" in the name | Package line | The name is not read |
| Classification "Packages", amount 0 | Package line, amount 0. The visit is 1 case | It is still a package |
| Package and its return (minus) | 1 case, amount 0 | A return lowers the amount |
| **New package, empty classification, code not in the list** | Not found, and **no message**. Changes 1, 5 and 2: it counts in INP or ICU. After all five: a visit with a charged room line still counts it in INP or ICU, a visit without one becomes a one-day case | The code reads no names |
| The code of Accommodation is in the list by mistake | All room lines become packages. INP and ICU have 0 nights | Remove the code. Check this first if the nights are suddenly 0 |
| Package line with an unknown Room Class, specialty or contractor | It waits, and is not in Packages yet | The same as version 7 |
| Service Package ID is `null`, or IT fills it later | No figure changes | It is not read. In version 7, with this column filled on every line of the example, all 34,950 became packages |

**The new package, in the example:** without DEMO-P02 in the list, and after all five changes, V3 shows as a one-day case of 7,300. INP does not change. With only Changes 1, 5 and 2, INP is 15,950 and 106.3%.

**Speed:** 100,000 inpatient lines with 300 codes needed 1 to 1.5 seconds on one laptop, with 1,000 codes 3.5 to 5 seconds. If it is slow, put the codes in a `Set` once, before the loop.

## How to test
If the row says nothing else: an inpatient line in the ward, in a visit that also has a charged room line. The list has only DEMO-P02.

| Given | Expected |
|---|---|
| Classification "Packages", or " packages ", code not in the list | Package line |
| Classification "Package", or "Packages 2" | INP: the whole text must be the same |
| Classification empty, code DEMO-P02, or " demo-p02 " | Package line |
| Classification empty, code DEMO-P0, or DEMO-P021 | INP: the whole code must be the same |
| Classification empty, name "PK-…", code DEMO-P09 | INP: a name is never read |
| Classification "Packages", Product Code empty | Package line |
| Code DEMO-P08, list row with "Counts for" empty | INP |
| Setting `package_category` empty, line without classification | INP. The form does not save an empty setting: "… must not be empty." |
| OPD or ER line, classification "Packages" or code DEMO-P02 | OPD and ER, as today |
| Service Package ID = 77 on a normal line | INP: no change |
| The shared example, with Changes 1, 5 and 2 | INP 8,950, 3 nights, 59.7%. Packages 2 cases, 16,000 |

## Still open
| Question | Who | Until then |
|---|---|---|
| How do we see a new package that is not in the list? PROPOSED, no code: a saved view in Dataverse with inpatient lines, name starts with "PK-", classification empty or not "Packages". An Admin looks once a month and adds the missing codes | Hussain | The developer repeats steps A2 to A6 once a month |
| Where does an Admin add or remove a package code? Prototype v3 has no screen for "Map source values" | Hussain | Add the row directly in the Dataverse table, and raise `settings_version` by hand |
| Will IT fill Service Package ID? | IT | It is not used. If it comes, compare it with our result first. Then it is a new decision |

The rule itself comes from our own data. It needs no answer from the claims head.
