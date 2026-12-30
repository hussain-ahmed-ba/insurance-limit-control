# Change 1: A room night is the service "Accommodation"

Insurance Limit Control. 30 Dec 2026. **PROPOSED. Not in version 7 on GitHub.** Only INP and ICU. Part of five changes: read and build them in this order: 1, 5, 2, 3, 4.

**When:** start only after Hussain says "go". Change 1 can go to users alone. Changes 5, 2, 3 and 4 go to users **together**, and only after Hussain writes that the claims head confirmed them. If the claims head says no to a rule, you get a new version of the file.

## In one minute
- **Now:** version 7 finds a room night by its **Product Classification**. In the real lines, "Accommodation", "Nursing Care" and "Medical Care" have the same classification: "Medical Services". With this value, a day that has only nursing care is also counted as a night.
- **Why it matters:** more nights give a higher limit total. Used % is then too low, and a loss can stay hidden.
- **New:** a line is a room line only when its **Service Name** is "Accommodation".
- **Tiny example:** a patient sleeps on 4 and 5 January and goes home on 6 January. On 6 January there is only nursing care. Version 7: 3 nights. Correct: 2 nights.

## The rule
A line is a **room line** when both are true:

1. The visit is an inpatient visit.
2. The **whole** Service Name is the same as the setting "Service name of a room night". Capital letters and spaces before or after the name make no difference.

**Setting:** key `room_service`, first value `Accommodation`, table System setting. Do not type the word in the calculation.
One patient + one date with a room line = one night. This part does not change. The amount of nursing care does not change either: it still counts as charge. It only makes no night.

**Why the name and not the Product Code?** Both work today, because Accommodation has one Product Code. We propose the name, because an Admin can read it in the setting and see that it is right.

## Columns
| Column in Dataverse | Our name | Used for |
|---|---|---|
| Service Name. **Check the logical name** | `service_name` | Is it a room line? **New use** |
| `ilc_visitclassification` | `visit_class` | Only inpatient |
| Room Class. **Check the logical name** | `room_class` | INP or ICU. It is filled on other inpatient lines too, so it does not prove a night |
| `ilc_patientcode` | `patient_id` | One patient |
| `ilc_servicedate` | `service_at` | The date of the night. The time decides the last room of a day |
| Quantity. **Check the logical name** | `quantity` | 3 = three nights |
| Product Classification. **Check the logical name** | `category` | **Not used for nights any more.** Still used for other figures |

## Steps
1. Read the setting `room_service`. If it is empty, no line is a room line.
2. For each line: `room = inpatient AND clean(Service Name) = clean(room_service)`. `clean` = remove the spaces before and after, then make capital letters.
3. Give the Room Class to the calculation only when `room` is true. Otherwise give an empty text.
4. If Quantity of a room line is above 1, make one line for each date. Divide the amount equally. Version 7 does this already.
5. Nights = number of different pairs of patient and date with a room line. Two rooms on one date: the last room line by time decides INP or ICU. Version 7 does this already.

## Example
Invented lines of the shared example. **Before** = version 7 with the category "Medical Services", without any of the five changes. **After** = the same, plus only this change. Both come from running the code.

| INP, limit 5,000 a night | Before | After Change 1 |
|---|---|---|
| Nights: V1 + V2 + V3 | 3 + 3 + 1 = **7** | 2 + 3 + 1 = **6** |
| Counted charge | 24,950 | 24,950 |
| Average a night | 3,564.29 | 4,158.33 |
| Limit total | 35,000 | 30,000 |
| Used % | 71.3% | 83.2% |

The night that goes away is V1 on 6 January, the day of discharge. ICU does not change: 2 nights, 10,000, used 80.6%.

After all five changes: 3 INP nights, 5,650 counted, used 37.7%. See CHANGE-5-room-line-amount-0.md, then CHANGE-2, CHANGE-3 and CHANGE-4.

## What to change in the code
| File | Function | Change |
|---|---|---|
| `columns.js` | `toLine` | The third value is now **all settings**, not one text. New test by name. New field `room` (true or false), read by `isRoom`. Also correct the comment above it, and take `room_category` out of `OPEN` |
| `first-rows.js` | `settings` | One new row: `room_service` |
| `checks.js` | `problemOfSetting` | Know the new key, and refuse an empty value. Without this, the form says "This setting is not known." |
| `engine.js` | `isRoom` (new), `prepare` | One small function says if a line is a room line. `prepare` uses it in two places. Changes 3, 4 and 5 use it too |
| Your file that reads the tables | the call of `toLine` | Give `settings`. Keep `room_service` as text: only the numbers become numbers. **An old call with a text gives 0 nights and no error** |

```js
// columns.js, before
function toLine(row, map, room_category) {
  ... room = !empty(room_category) && row.category === room_category;
      room_class: room ? row.room_class : '',
// columns.js, after
function toLine(row, map, settings) {
  const same = t => String(t ?? '').trim().toUpperCase();
  ...
  const room = inpatient && same(settings.room_service) !== '' && same(row.service_name) === same(settings.room_service);
      room, room_class: room ? row.room_class : '',
// engine.js, new, above prepare. room_class alone is for lines that do not come from toLine, for example the test set
const isRoom = line => line.room || !!line.room_class;
// engine.js, prepare, two places, before → after
const n = line.room_class && line.quantity > 1 ...   →   const n = isRoom(line) && line.quantity > 1 ...
if (l.room_class && !l.credit && ...                 →   if (isRoom(l) && !l.credit && ...
// first-rows.js, new row
['room_service', 'Service name of a room night', 'text', 'Accommodation'],
// checks.js, new line in problemOfSetting, above its last return
if (key === 'room_service') return tidy(value) ? '' : `${name} must not be empty.`;
// your call, before and after
LimitColumns.toLine(r, map, ROOM)   →   LimitColumns.toLine(r, map, settings)
```
Do not shorten the line `const room`. Without the check of the empty setting, every inpatient line with an empty Service Name becomes a room line.

**Change later, together with the code:**
- **Table and screen:** no new table or column. One new row in System setting, shown on the page System settings.
- **Prototype:** show the new setting on the page System settings. The prototype has its own `toLine`, which finds the invented room line by its code `DEMO-N01`, so its nights do not change. Only the name of that line changes, from "Room and nursing" to "Accommodation".
- **Card:** "Nights" in MEASURES.md. Also the text about the room category in DATA.md, COLUMNS.md and the README of the code, and the question in GUIDE.md, part 13. The number of settings in DATA.md, GUIDE.md and the README is one more.
- **Test:** `test.js`, part 6. Give `S` in place of `ROOM`, and find the room line by `ServiceEnName`. Add the cases below.

## Special cases
| Case | Result | Why |
|---|---|---|
| Day with only "Nursing Care" or "Medical Care" | No night. The charge still counts | It is care, not a room |
| "Companion accommodation", "Accommodation difference" | No night | Only the whole name counts, never a part of it |
| Setting misspelled, empty or missing, or Dotcare changes the name | **0 nights in INP and ICU.** The charge stays, average and used % are empty, status "Not enough data". There is no error message | No name fits. After Change 4 it is worse: these visits move to packages or one-day cases |
| Quantity 3 | 3 nights on 3 dates, a third of the amount each | As in version 7. In the real lines it is always 1 |
| Room Class empty or unknown on a room line | The line waits: no night and no charge until it is mapped | As in version 7. The app cannot know INP or ICU |
| Room line with a minus | No night. It lowers the charge | As in version 7. We saw no minus in real lines |
| OPD or ER line with this name | No night, and not divided over dates | The rule is only for inpatient lines |
| Two room lines on one date | One night | As in version 7 |
| Room line in ICU at 08:00, nursing care in the ward at 20:00 | One ICU night. Version 7: one INP night | Only a room line decides the unit |
| Room line with amount 0 | Still a night here | See CHANGE-5-room-line-amount-0.md |
| Service Package ID is `null` in Dataverse | Give an empty text to `toLine`, not `null` | Version 7 makes the text "null" from it. Then every inpatient line is a package and there are 0 nights. CHANGE-2-package-lines.md removes this |

## How to test
One inpatient patient, room class of INP, 4 January, if nothing else is written. All were run with invented lines, on a copy of the code with only this change. **Run this table before you build the other changes.** After all five changes, a visit without a charged night is no longer in INP: its charge shows in one-day cases or in Packages, and the shared example gives 3 nights and 37.7%.

| Given | Expected |
|---|---|
| Accommodation on 4 and 5 January, Nursing Care on 4, 5 and 6 January | 2 nights |
| Only Nursing Care | 0 nights, the charge is still there |
| "Accommodation", "accommodation", and the name with spaces before and after | 1 night each |
| "Accommodations", "Accomodation", "Companion accommodation" | 0 nights |
| Quantity 3 from 30 January, amount 1,800 | 30 and 31 January, 1 February: 600 each |
| Nursing Care with quantity 3, and one Accommodation | 1 night. Version 7: 3 |
| Accommodation on 30 and 31 January and 1 February. On 2 February only Nursing Care | January 2, February 1. Version 7: 2 and 2 |
| Ward room line at 20:00. ICU room line at 19:59, or at 20:01 | One INP night, or one ICU night |
| OPD line "Accommodation", quantity 3 | 0 nights, one line on its own date |
| Setting "Acommodation" (misspelled), or an empty setting | Both: 0 nights, average and used % empty, charge unchanged. The form refuses only the empty one. It cannot see a wrong spelling |
| Setting empty, line with an empty Service Name | 0 nights |
| The shared example | INP 6 nights, average 4,158.33, used 83.2%. ICU 2 nights |

## Still open
| Question | Who answers | Until then |
|---|---|---|
| What are the logical names of Service Name, Room Class, Quantity and Product Classification? | The developer, from the table `ilc_servicelines` | Do not guess them |
| Should the app show a note when a load has inpatient lines but no room line? Example: "No room night found. Check the setting." We recommend yes | Hussain | No note. The user only sees "Not enough data" |

No question for the claims head: this comes from our own data.
