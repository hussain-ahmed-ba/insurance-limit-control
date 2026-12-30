/* Insurance Limit Control: the test. Run: node code/test.js
   1. The numbers that must match (from the business). 2. The small test set, load by load, with counts made by hand.
   3. Limits: before, on and after. 4. The rules. Invented data only. */
'use strict';
const fs = require('fs'), path = require('path'), E = require('./engine.js'), R = require('./rules.js'), F = require('./first-rows.js'), C = require('./checks.js'), K = require('./columns.js');
let ok = 0; const bad = [], list = [];
const near = (a, b) => typeof b === 'number' && typeof a === 'number' ? Math.abs(a - b) < .005 : JSON.stringify(a) === JSON.stringify(b);
const is = (name, got, want) => { list.push([name, want, got]); near(got, want) ? ok++ : bad.push(`${name}: expected ${JSON.stringify(want)}, got ${JSON.stringify(got)}`); };
const S = F.settings_values(), OPD = F.limit_rules[0], sum = (count, eligible, excluded = 0, rule = OPD) => E.summary({ count, eligible, excluded, counted: eligible - excluded }, rule);
const small = { ...OPD, min_count: 1 };

/* ---------- 1. Numbers that must match ---------- */
{
  let s = sum(100, 125000, 15000); is('Average', s.average, 1100); is('Used %', +s.used_pct.toFixed(1), 95.7); is('Room left', s.room_left, 5000); is('Status', s.status, 'Warning');
  s = sum(101, 125000, 15000); is('One more patient, chemotherapy only: average', +s.average.toFixed(2), 1089.11); is('Same: room left', s.room_left, 6150);
  let p = E.project({ count: 400, counted: 480000 }, { new_a_day: 35, charge_a_day: 0 }, 21, OPD);
  is('Expected patients', p.count, 1135); is('Allowed a day', +p.allowed_a_day.toFixed(2), 39297.62); is('Highest average per new patient', +p.highest_average.toFixed(2), 1122.79);
  p = E.project({ count: 1000, counted: 1400000 }, { new_a_day: 40, charge_a_day: 0 }, 5, OPD); is('Smallest loss', p.smallest_loss, 20000); is('No highest average when the loss is certain', p.highest_average, null);
  is('New patients needed', E.patientsNeeded(130000, 1150, 500), 200);
  s = sum(5000, 6000000); is('Example month: average', s.average, 1200); is('Example month: excess', s.loss, 250000);
  s = sum(100, 120000); is('100 patients, net amount', +s.used_pct.toFixed(1), 104.3); s = sum(100, 120000 * .85); is('Same, company share', +s.used_pct.toFixed(1), 88.7);
}

/* ---------- 2. The small test set ---------- */
const read = f => { const [h, ...r] = fs.readFileSync(path.join(__dirname, f), 'utf8').trim().split(/\r?\n/).map(l => l.split(',')); return r.map(x => Object.fromEntries(h.map((k, i) => [k, x[i]]))); };
const all = read('test-lines.csv').map(l => ({ ...l, quantity: +l.quantity, unit_price: +l.unit_price, net_amount: +l.net_amount, company_share: +l.company_share }));
const code = (service_code, category, where, insurer = 'Bupa') => ({ insurer, service_code, service_name: 'DEMO name', category, ...Object.fromEntries(['OPD', 'ER', 'INP', 'ICU'].map(d => ['excluded_' + d.toLowerCase(), where.split(' ').includes(d)])) });
const codes = [...['DEMO-H01', 'DEMO-H02', 'DEMO-H03'].map(c => code(c, 'Chemotherapy', 'OPD ER')), code('DEMO-R02', 'MRI', 'INP ICU'), code('DEMO-R03', 'CT', 'INP ICU'), code('DEMO-M02', 'Other', '')];
const accounts = new Map([['BUPA', 'BUPA'], ['BUPA ARAMCO', 'BUPA']]), months = ['2026-12', '2027-01'];
const load = n => ({ months, lines: all.filter(l => l.in_load.split(' ').includes(String(n))) });
/* Everything that a page calculates after a load */
function calculate(saved, date, set = S) {
  const now = E.prepare(saved, { codes, settings: set, accounts }), past = now.lines.filter(l => E.monthOf(l.service_date) < E.monthOf(date));
  const jan = now.lines.filter(l => E.monthOf(l.service_date) === E.monthOf(date)), g = k => jan.filter(l => l.group === k), rule = k => F.limit_rules.find(r => r.limit_group === k);
  const history = E.history(['2026-10', '2026-11', '2026-12'].flatMap(m => E.monthlyResult(past, m)));
  return { now, past, jan, history, opd: g('OPD'), OPD: sum2(g('OPD'), 'OPD', OPD), INP: sum2(g('INP'), 'INP', rule('INP')), ICU: sum2(g('ICU'), 'ICU', rule('ICU')), outside: E.outsideRate(jan), targets: E.targets(g('OPD'), history, OPD, set) };
}
const sum2 = (l, g, rule) => E.summary(E.totals(l, g), rule);
const start = all.filter(l => l.in_load === 'history'), one = E.applyLoad(start, load(1), S), two = E.applyLoad(one.lines, load(2), S);
is('Load 1', one.state, 'Complete'); is('Load 2', two.state, 'Complete');
const a = calculate(one.lines, '2027-01-26'), b = calculate(two.lines, '2027-01-26');
/* By hand. P12 with Bupa Aramco is not a new patient. P24 (cancelled) and P28 (unknown contractor) do not count. */
is('Load 1: patients', a.OPD.count, 17); is('Load 1: counted charge', a.OPD.counted, 11840); is('Load 1: not in limit', a.OPD.excluded, 8440); is('Load 1: eligible', a.OPD.eligible, 20280);
/* Load 2: one line cancelled (−200), a late charge (+120), a new patient (+480) */
is('Load 2: patients', b.OPD.count, 18); is('Load 2: counted charge', b.OPD.counted, 12240); is('Load 2: average', b.OPD.average, 680); is('Load 2: limit total', b.OPD.limit_total, 20700); is('Load 2: room left', b.OPD.room_left, 8460);
is('Fewer than 50 patients', b.OPD.status, 'Not enough data');
is('Waiting: unknown department and contractor', b.now.waiting.map(l => l.patient_id).sort(), ['P14', 'P28']);
is('ICU nights', b.ICU.count, 2); is('ICU counted', b.ICU.counted, 9600);
/* P15: 12, 13, 14. P16: 15, 16. P25: 20 (ward was the last room of the day), 21, 22. P26: 1 and 2 January */
is('Ward nights', b.INP.count, 10); is('INP counted', b.INP.counted, 16640); is('INP not in limit: 500.01 and MRI', b.INP.excluded, 1680);
is('A stay over the month end: nights in December', b.now.lines.filter(l => l.patient_id === 'P26' && l.night && l.service_date < '2027-01-01').length, 2);
is('Packages', b.outside.packages, { cases: 1, amount: 9600 }); is('One-day cases', b.outside.one_day_cases, { cases: 1, amount: 2800 });
{
  const sp = E.rows(b.opd, 'specialty', 'OPD', OPD), one = k => sp.find(x => x.item === k), dr = k => E.rows(b.opd.filter(l => l.doctor === 'DR05'), k, 'OPD', OPD);
  is('Orthopedics', one('Orthopedics').counted, 4480); is('Cardiology', one('Cardiology').counted, 2560); is('Family Medicine: two equal services both count', one('Family Medicine').counted, 2080); is('Emergency, in OPD and ER', one('Emergency').counted, 3120);
  is('Oncology: the patient counts, the charge does not', [one('Oncology').patients, one('Oncology').counted, one('Oncology').excluded], [1, 0, 8440]);
  is('Specialties add up to the total', E.money(sp.reduce((t, x) => t + x.counted, 0)), b.OPD.counted); is('OPD + ER = the total, not double', E.money(E.rows(b.opd, 'department', 'OPD', OPD).reduce((t, x) => t + x.counted, 0)), b.OPD.counted);
  is('Patients of the specialties are more than the total: P01, P02 and P12 have two', sp.reduce((t, x) => t + x.patients, 0), 18 + 3);
  is('DR05 by diagnosis', dr('main_diagnosis').map(x => [x.item, x.counted]), [['Cough', 400], ['No diagnosis', 400]]); is('DR05 by service: the same total', dr('service_name').reduce((t, x) => t + x.counted, 0), 800);
  is('Charge by type adds up', E.money(E.byType(b.opd).reduce((t, x) => t + x.amount, 0)), b.OPD.eligible);
}
/* The history, by hand: 300 patients and 384,000 in Orthopedics. Chemotherapy is out of the past months too. */
is('Normal average, Orthopedics', b.history.get('OPD › Orthopedics'), { patients: 300, counted: 384000 }); is('Normal average, Oncology', b.history.get('OPD › Oncology'), { patients: 30, counted: 7200 });
is('A late charge of December goes to December', [a.history.get('OPD › Family Medicine'), b.history.get('OPD › Family Medicine')], [{ patients: 240, counted: 96000 }, { patients: 241, counted: 96144 }]);
is('Two specialties, one patient', b.history.get('OPD').patients, 213 + 213 + 215);
/* Each level adds up to the level above */
for (const [n, x] of [['Load 1', a], ['Load 2', b]]) {
  const t = x.targets, up = p => t.rows.filter(r => r.parent === p), total = l => E.money(l.reduce((s, r) => s + r.amount, 0));
  is(n + ': departments = limit total', total(up('')), t.limit_total); for (const r of t.rows.filter(r => r.level !== 'Doctor')) is(`${n}: ${r.path} = the rows below`, total(up(r.path)), E.money(r.amount));
}
{ const x = E.targetOf(b.targets, 'Doctor', 'DR06'); is('A doctor in OPD and ER: one figure', [x.patients, E.money(x.counted), x.source], [5, 3120, 'More than one row']); is('A new doctor uses the specialty', b.targets.rows.find(r => r.item === 'DR05').source, 'From Family Medicine'); }
/* Invited on 27 January: patients whose first visit was on day 27 or later. Orthopedics cost 25% less then. Cardiology has only 6, so the normal average. */
{
  const u = E.usualCharge(b.past, 27, b.history, S); is('Usual charge, Orthopedics', u('Orthopedics').source, 'First visit on this day or later'); is('Usual charge is lower than normal', E.money(u('Orthopedics').charge), 960); is('Usual charge, too few patients', [u('Cardiology').source, u('Cardiology').charge], ['Normal average', 1120]);
  is('Usual charge, unknown specialty', u('Dentistry').charge, null);
}
is('Came more than once: the credit of P04 is no second day', E.cameMoreThanOnce(b.opd), 4);
{ /* A credit lowers the charge. It is no patient, no visit, no service and no night. */
  const l = (quantity, share, more = {}) => ({ visit_id: 'V' + share, patient_id: 'C', contractor: 'BUPA', department: 'OPD', service_date: '2027-01-08', doctor: 'D', specialty: 'S', service_code: 'X', service_name: 'X', category: 'Lab', quantity, unit_price: 100, net_amount: share, company_share: share, line_status: 'Active', ...more });
  const ready = (...x) => E.prepare(x, { settings: S }).lines, both = ready(l(1, 100, { service_date: '2027-01-05' }), l(-1, -40)), only = ready(l(-1, -40)), row = E.rows(both, 'doctor', 'OPD', OPD)[0];
  is('A credit with its charge', [E.totals(both, 'OPD').patients, E.totals(both, 'OPD').counted, row.services_a_patient, row.visits_a_patient, E.daysVisited(both).get('C')], [1, 60, 1, 1, 1]);
  is('Only a credit this month: no patient, no average, no target', [sum2(only, 'OPD', OPD).count, sum2(only, 'OPD', OPD).average, sum2(only, 'OPD', OPD).used_pct, E.targets(only, new Map(), OPD, S).rows[2].target_today, E.targets(only, new Map(), OPD, S).rows[2].average], [0, null, null, null, null]);
  { const room = (department, service_time) => l(1, 100, { department, room_class: 'Room', service_time }), icuLast = [room('INP', '08:00'), room('ICU', '20:00')], unit = x => ready(...x).filter(y => y.night).map(y => y.department);
    is('ICU and ward on one date: the last by time, in any order of the load', [unit(icuLast), unit(icuLast.reverse())], [['ICU'], ['ICU']]); }
  { const x = ready(l(6, 100, { department: 'INP', room_class: 'Ward', specialty: 'IM' }), l(1, 26000, { department: 'INP', specialty: 'Orthopedics' })), y = E.rows(x, 'specialty', 'INP', { limit_amount: 5000 }), z = E.rows(x, 'patient_id', 'INP', { limit_amount: 5000 });
    is('INP: a specialty has a charge and a share, but no nights, no average, no limit', [y.map(q => q.item + ' ' + q.counted), y.some(q => q.count !== null || q.average !== null || q.against_limit !== null)], [['Orthopedics 26000', 'IM 100'], false]);
    is('INP: a patient has nights and an average', [z[0].count, z[0].average], [6, 4350]); }
  is('A credit of a room line is no second night', E.totals(ready(l(1, 100, { department: 'INP', room_class: 'Ward' }), l(-1, -100, { department: 'INP', room_class: 'Ward', service_date: '2027-01-09' })), 'INP').count, 1);
}
is('No history of its own: "against its own normal" is not known', [b.targets.rows.find(r => r.item === 'DR05').vs_normal_pct, b.targets.rows.find(r => r.item === 'DR01').vs_normal_pct !== null], [null, true]);
{ const s3 = { ...S, pace_days: 3 }, x = E.forecast({ now: { count: 60, counted: 60000 }, earlier: { count: 30, counted: 30000 }, day: 10, days_left: 10, last_month: null, rule: OPD, settings: s3 }); is('The days of the recent pace are a setting', [x.recent.new_a_day, x.since.new_a_day], [10, 6]); }
/* The load itself */
is('The same load again changes nothing', calculate(E.applyLoad(two.lines, load(2), S).lines, '2027-01-26').OPD, b.OPD);
is('Lines missing', E.applyLoad(one.lines, { ...load(2), expected_lines: 9999 }, S).state, 'Failed'); is('Empty load', E.applyLoad(one.lines, { months, lines: [] }, S).state, 'On hold');
{ const half = { months, lines: load(2).lines.filter(l => l.service_date < '2027-01-15') }, r = E.applyLoad(two.lines, half, S); is('The month falls too much', [r.state, r.lines === two.lines], ['On hold', true]); is('An Admin accepts it', E.applyLoad(two.lines, { ...half, accepted: true }, S).state, 'Complete'); }
is('Day 1: an empty month is normal', E.applyLoad(two.lines, { months: ['2027-01', '2027-02'], lines: load(2).lines.filter(l => l.service_date >= '2027-01-01') }, S).state, 'Complete');
is('A line of another month', E.applyLoad(two.lines, { months: ['2027-01'], lines: load(2).lines }, S).state, 'Failed');
is('Net amount as the amount that counts', E.money(calculate(two.lines, '2027-01-26', { ...S, amount_that_counts: 'net_amount' }).OPD.counted), E.money(b.opd.filter(l => !l.reason).reduce((t, l) => t + l.net_amount, 0)));

/* ---------- 3. Before, on and after each limit ---------- */
const st = c => sum(100, c).status;
is('89.99%', st(103488.5), 'Within limit'); is('90%', st(103500), 'Warning'); is('99.996% shows 100.00% but is Warning', [st(114995.4), sum(100, 114995.4).used_pct.toFixed(2)], ['Warning', '100.00']);
is('100%', st(115000), 'Over limit'); is('119.99%', st(137988.5), 'Over limit'); is('120%', st(138000), 'Above tolerance'); is('0 patients', sum(0, 0).status, 'Not enough data'); is('49 patients', sum(49, 90000).status, 'Not enough data'); is('50 patients', sum(50, 90000).status, 'Above tolerance');
{ const l = Array.from({ length: 11500 }, () => ({ patient_id: 'P', amount: .1, reason: '' })); is('11,500 times 0.10 is exactly the limit', E.summary(E.totals(l, 'OPD'), small).status, 'Over limit'); }
{
  const x = p => ({ group: 'INP', department: 'INP', contractor: 'BUPA', category: 'Medication', service_code: 'X', unit_price: p, service_date: '2027-01-05' }); is('500.00', E.exclusionReason(x(500), new Map(), S), ''); is('500.01', E.exclusionReason(x(500.01), new Map(), S), 'Medication above SAR 500 a unit'); is('500.01 in OPD counts', E.exclusionReason({ ...x(500.01), group: 'OPD', department: 'OPD' }, new Map(), S), '');
  /* The exclusion table: insurer, code, and one Yes or No for each department */
  const long = 'DEMO-31-CHARACTERS-LONG-CODE-XY', i = E.codeIndex([code('DEMO-A', 'CT', 'INP'), code('demo-b', 'MRI', 'OPD ER INP ICU'), code(long, 'Other', 'OPD'), code('DEMO-N', '', 'OPD'), { ...code('DEMO-Y', 'CT', ''), excluded_opd: 'Yes', excluded_er: 'No' }]);
  const why = (service_code, department, contractor = 'BUPA') => E.exclusionReason({ service_code, department, contractor, group: E.groupOf({ department }) }, i, S);
  is('A code: OPD no, ER no, INP yes, ICU no', ['OPD', 'ER', 'INP', 'ICU'].map(d => why('DEMO-A', d)), ['', '', 'CT', '']);
  is('A code: small letters and a space at the end are the same', [why('DEMO-B', 'OPD'), why('Demo-b ', 'ER')], ['MRI', 'MRI']);
  is('A code of another insurer does not count', why('DEMO-B', 'OPD', 'DEMO INSURER'), '');
  is('A code with 31 characters, and never a part of a code', [long.length, why(long, 'OPD'), why(long.slice(0, 30), 'OPD')], [31, 'Other', '']);
  is('No category, and Yes or No as a text from an import', [why('DEMO-N', 'OPD'), why('DEMO-Y', 'OPD'), why('DEMO-Y', 'ER')], ['No category', 'CT', '']);
  /* Chemotherapy leaves the actual and the target, also in the months before. One patient has 1,000 + 1,000 chemotherapy, the other one 1,000 */
  const l = (patient_id, specialty, service_code, service_date) => ({ patient_id, visit_id: patient_id + service_date, contractor: 'BUPA', department: 'OPD', specialty, doctor: specialty, service_code, category: 'C', quantity: 1, unit_price: 1000, company_share: 1000, service_date, line_status: 'Active' });
  const ls = ['2026-12-05', '2027-01-05'].flatMap(d => [l('P1', 'A', 'DEMO-V', d), l('P1', 'A', 'DEMO-H01', d), l('P2', 'B', 'DEMO-V', d)]), s1 = { ...S, min_patients_history: 1 };
  const row = list => { const x = E.prepare(ls, { codes: list, settings: s1 }).lines, of = m => x.filter(y => E.monthOf(y.service_date) === m), t = E.targets(of('2027-01'), E.history(E.monthlyResult(of('2026-12'), '2026-12')), OPD, s1).rows.find(r => r.level === 'Specialty' && r.item === 'A'); return [t.average, E.money(t.target_today)]; };
  is('Chemotherapy leaves the actual and the target', [row([]), row(codes)], [[2000, 1533.33], [1000, 1150]]);
}
{ const r = [{ ...OPD, valid_to: '2027-01-14' }, { ...OPD, limit_amount: 1200, valid_from: '2027-01-15' }]; is('The limit changes in the month', ['2027-01-14', '2027-01-15', '2026-12-31'].map(d => (E.limitRule(r, 'OPD', d) || {}).limit_amount), [1150, 1200, undefined]); }
{ /* 10 patients a day for 7 days, then 12 or 13 */
  const days = n => { const l = []; for (let d = 1; d <= 8; d++) for (let i = 0; i < (d < 8 ? 10 : n); i++) l.push({ patient_id: d + '-' + i, amount: 100, reason: '', night: 0, service_date: `2027-01-0${d}` }); return E.dayByDay(l, 'OPD', OPD, '2027-01-08', S); };
  is('Busy day: exactly 120% is not above', days(12)[7].busy, false); is('Busy day: 130%', days(13)[7].busy, true); is('No mark in the first 7 days', days(13).slice(0, 7).some(x => x.busy), false);
}
is('Met on the exact amount', E.metOrMissed(1000, 1000), 'Met'); is('Missed', E.metOrMissed(1000.01, 1000), 'Missed'); is('Nothing allowed, nothing charged', E.metOrMissed(0, -500), 'Met');
is('No loss, no patients needed', E.patientsNeeded(0, 1150, 500), 0); is('A patient who costs the limit never helps', E.patientsNeeded(1000, 1150, 1150), null);
{ const c = (usual, open = true, patients = 10) => E.campaignAdvice({ usual, limit: 1150, open, patients }, S); is('Campaigns: 79.9%, 80%, 100%, above', [c(919.99), c(920), c(1150), c(1150.01)], ['More', '', '', 'Fewer']); is('Campaigns: closed, 9 patients, not known', [c(500, false), c(500, true, 9), c(null)], ['', '', '']); }
{
  const f = (day, now, before, last_month) => E.forecast({ now, earlier: before, day, days_left: 31 - day, last_month, rule: OPD, settings: S }), n = (count, counted) => ({ count, counted }), last = { new_a_day: 30, charge_a_day: 36000 };
  let x = f(7, n(210, 200000), n(0, 0), last); is("Day 7: last month's pace", [x.uses_last_month, x.recent, x.worse.count], [true, null, 210 + 720]); x = f(8, n(240, 240000), n(30, 30000), last); is('Day 8: both paces', [x.uses_last_month, x.recent.count, x.since.count], [false, 240 + 690, 240 + 690]);
  x = f(20, n(600, 600000), n(390, 300000)); is('The worse pace decides', x.worse === x.recent && x.recent.used_pct > x.since.used_pct, true); x = f(31, n(900, 990000), n(700, 800000)); is('Last day: expected = now', [x.worse.count, x.worse.counted, x.worse.allowed_a_day], [900, 990000, null]);
}
is('Months in a row', [E.monthsInARow(['2026-11', '2026-12', '2027-01'], '2027-01'), E.monthsInARow(['2026-11', '2027-01'], '2027-01'), E.monthsInARow(['2026-12', '2026-11'], '2027-01'), E.monthsInARow([], '2027-01')], [3, 1, 2, 0]);
is('Same day last month: 31 March → 28 February', E.sameDayLastMonth([{ group: 'OPD', service_date: '2027-02-28', patient_id: 'A' }, { group: 'OPD', service_date: '2027-03-01', patient_id: 'B' }], '2027-03-31'), 1);
is('Result', [E.resultOf(1000, 999.9), E.resultOf(1000, 1000)], ['Improved', 'No improvement']);
{
  const page = { load_id: 7, settings_version: 3 }; is('An old page: a new load, or changed settings', [page, { ...page, load_id: 8 }, { ...page, settings_version: 4 }].map(now => E.pageIsOld(page, now)), ['', 'New figures are ready. Refresh', 'Settings changed. Refresh']);
  const al = (now, sent, send_when = 'Warning') => E.newAlerts({ send_when }, { now }, { now: sent, expected: 0 }).length; is('Alerts: first, the same again, worse, better, not asked for', [al('Warning', 0), al('Warning', 1), al('Over limit', 1), al('Warning', 2), al('Warning', 0, 'Over limit')], [1, 0, 1, 0, 0]);
}

/* ---------- 4. The rules ---------- */
{
  const T = { action_types: F.action_types, teams: F.teams }, ONCE = 'Without approval', WAIT = 'With approval', FOUND = 'The ones found', ALL = 'Whole account', MORE = 'Increase campaign volume', LESS = 'Decrease campaign volume', REV = 'Review specialty charge';
  const sp = (item, above_target_pct, usual_charge = 700, more = {}) => ({ item, patients: 50, counted: 50000, average: 1000, target_today: 900, above_target_pct, above_target_amount: above_target_pct * 100, vs_normal_pct: 5, open_to_campaigns: 1, usual_charge, ...more });
  const account = (more = {}) => [{ item: 'Bupa, AHJ', patients: 800, counted: 980000, used_pct: 116, expected_used_pct: 121, status_now: 2, expected_status: 3, patients_vs_normal_pct: 100, above_target_amount: 60000, ...more }];
  const facts = (more = {}) => ({ stop: '', limit_amount: 1150, used: { loss: 60000 }, Doctors: [{ ...sp('Dr Z', 25), specialty: 'A' }], Specialties: [sp('A', 40, 1500), sp('B', 10), sp('C', -5), sp('D', 5, 1000)], Account: account(), ...more });
  const task = (action_type, target, team = 'Networking', sending = ONCE) => ({ kind: 'Task', action_type, for_whom: Array.isArray(target) ? 'Chosen specialties' : target, specialties: Array.isArray(target) ? target : [], team, due_days: 2, sending }), alert = for_whom => ({ kind: 'Alert', for_whom });
  const rule = (rule_id, when, actions, more = {}) => ({ rule_id, name: 'Rule ' + rule_id, account: 'Bupa', limit_group: 'OPD', on: true, account_status: '', status_of: 'Now', look_at: '', names: [], above_target_pct: '', patients_below_pct: '', ...when, actions, ...more });
  const OVER = { account_status: 'Over limit' }, any = above_target_pct => ({ look_at: 'Specialty', above_target_pct }), ctx = (rules, f = facts(), actions = [], today = '2027-01-27', teams = F.teams) => ({ rules, actions, factsFor: () => f, settings: S, today, ...T, teams });
  const run = (...a) => R.runRules(ctx(...a)), show = l => l.map(x => `${x.change}: ${x.task ? `${x.task.action_type} · ${x.task.item} · ${x.task.team}` : x.note || x.rule_id}`).sort(), save = l => l.filter(x => x.task).map(x => ({ ...x.task, state: x.change === 'Send' ? 'Open' : 'Suggested' }));
  const on = (when, f) => R.checkRule(rule('X', when, []), ctx([], f)).on, X = rule('X', { ...OVER, ...any(10) }, [task(MORE, ['C', 'D']), task(REV, FOUND, 'OPD Coordinators', WAIT), alert(ALL)]), first = run([X]), saved = save(first);
  is('Rule: one list, one review for each found, sent and waiting', show(first), [`Send: ${MORE} · C, D · Networking`, `Suggest: ${REV} · A · OPD Coordinators`, `Suggest: ${REV} · B · OPD Coordinators`]);
  is('Rule: run again, nothing new', run([X], facts(), saved), []);
  is('Rule: only the account is not true, all waiting tasks expire', show(run([X], facts({ Account: account({ status_now: 1 }) }), saved)), ['Expire: The reason is gone', 'Expire: The reason is gone']);
  is('Rule: switched off, waiting tasks expire, the sent one goes on', run([{ ...X, on: false }], facts(), saved).map(x => x.action.state), ['Suggested', 'Suggested']);
  is('Rule: data is late, nothing starts and nothing expires', run([X], { stop: 'Data is late' }, saved), []);
  is('Rule: no ticked line is never true', on({}), false);
  is('Above target: 9.9 no, exactly 10 yes, also when the computer says 9.9999999', [9.9, 10, (1.1 - 1) * 100, 9.99999999].map(v => on(any(10), facts({ Specialties: [sp('A', v)] }))), [false, true, true, true]);
  is('Above target by 0: exactly on the target is not above', [0, 0.1, null].map(v => on(any(0), facts({ Specialties: [sp('A', v)] }))), [false, true, false]);
  is('9 patients do not count', on(any(0), facts({ Specialties: [sp('A', 50, 700, { patients: 9 })] })), false);
  is('Few patients: 89.9 yes, 90 no, not known no', [89.9, 90, null].map(v => on({ patients_below_pct: 90 }, facts({ Account: account({ patients_vs_normal_pct: v }) }))), [true, false, false]);
  { const seven = facts({ Specialties: 'ABCDEFG'.split('').map((x, i) => sp(x, 20 - i)) }), n = names => R.checkRule(rule('X', { ...any(0), names }, []), ctx([], seven)).found.length; is('"Any" takes the largest 5, chosen names are never cut', [n([]), n('ABCDEFG'.split(''))], [5, 7]); }
  is('Left out, with the reason', R.checkRule(rule('X', { ...any(30), names: ['A', 'B', 'C', 'Z'] }, []), ctx([])).left_out.map(x => x.item + ' ' + x.why), ['B is 10% above, less than 30%', 'C is not above its target', 'Z has no patients this month']);
  is('A campaign goes only to a specialty that is open to campaigns', run([X], facts({ Specialties: [sp('A', 40), sp('C', -5), sp('D', 5, 700, { open_to_campaigns: 0 })] })).filter(x => x.change === 'Send').map(x => x.task.item), ['C']);
  is('A team that is Off gets no task', run([X], facts(), [], undefined, F.teams.map(x => x.team_name === 'Networking' ? { ...x, state: 'Off' } : x)).filter(x => x.change === 'Send'), []);
  const rejected = saved.map(x => x.state === 'Suggested' ? { ...x, state: 'Rejected', ended_on: '2027-01-27' } : x); is('Rejected: back after 7 days, not after 6', ['2027-02-02', '2027-02-03'].map(d => run([X], facts(), rejected, d).length), [0, 2]);
  /* Two rules */
  const two = (a, b) => [rule('P', OVER, [a]), rule('Q', OVER, [b])], both = (a, b) => [two(a, b), two(b, a)].map(l => show(run(l)));
  is('Two rules, one says "With approval": the task waits, in both orders', both(task(MORE, ['C'], 'Networking', WAIT), task(MORE, ['C'])), Array(2).fill([`Suggest: ${MORE} · C · Networking`]));
  is('Two lists share a specialty: it is in one task, and nobody is lost', both(task(MORE, ['C', 'D']), task(MORE, ['D', 'B'])).map(l => l.flatMap(x => x.split(' · ')[1].split(', ')).sort()), [['B', 'C', 'D'], ['B', 'C', 'D']]);
  is('The shared one waits, the others go out', both(task(MORE, ['C', 'D']), task(MORE, ['D'], 'Networking', WAIT)), Array(2).fill([`Send: ${MORE} · C · Networking`, `Suggest: ${MORE} · D · Networking`]));
  is('More and fewer for the same specialty: both wait', both(task(MORE, ['C']), task(LESS, ['C'])), Array(2).fill([`Suggest: ${LESS} · C · Networking`, `Suggest: ${MORE} · C · Networking`]));
  { const l = two(task(REV, ['A'], 'Insurance', WAIT), task(REV, ['A'], 'Insurance', WAIT)), w = save(run(l)); l.find(r => r.rule_id === w[0].rule_id).on = false; const other = l.find(r => r.on).rule_id;
    is('A shared task stays when one of its two rules is off', show(run(l, facts(), w)), ['Refresh: ' + other]); l.forEach(r => { r.on = false; }); is('It expires when both are off', show(run(l, facts(), w)), ['Expire: The reason is gone']); }
  is('Fixed approval: a doctor, HR, follow-ups, an own action', [['Other', FOUND, 'Insurance', 'Doctor'], ['Other', ALL, 'HR'], ['Offer another date for non-urgent follow-ups', ALL, 'CRM'], ['My own action', ALL, 'CRM'], ['Other', ALL, 'CRM']].map(([a, w, t, look_at]) => R.atOnce({ look_at }, task(a, w, t), F.action_types, F.teams)), [false, false, false, false, true]);
  is('The whole account covers each specialty, in any order of the lines', [[ALL, FOUND], [FOUND, ALL]].map(l => show(run([rule('P', { ...OVER, ...any(10) }, l.map(w => task('Other', w, 'Insurance', WAIT)))]))), Array(2).fill(['Suggest: Other · Bupa, AHJ · Insurance']));
  is('Two rules, two due dates: the first date counts, in both orders', [0, 1].map(k => { const l = two({ ...task(MORE, ['C']), due_days: 9 }, task(MORE, ['C'])); return run(k ? l.reverse() : l).map(x => x.task.due_on); }), [['2027-01-29'], ['2027-01-29']]);
  { const g = rule('G', { ...OVER, ...any(10), names: ['A', 'B', 'C'] }, [task(LESS, FOUND, 'CRM', WAIT)]), w = save(run([g])), next = facts({ Specialties: [sp('A', 90), sp('B', 10), sp('C', 20)] }), ch = run([g], next, w);
    is('A list that grows: a new task for the new one, and a new reason for the old task', [show(ch), /A is 90% above/.test(ch.find(x => x.change === 'Refresh').reason)], [['Refresh: G', `Suggest: ${LESS} · C · CRM`], true]); }
  { const g = rule('G', { ...OVER, ...any(10) }, [task(REV, FOUND, 'Insurance', WAIT), { ...task(REV, ['A'], 'Insurance', WAIT), due_days: 1 }]); is('Two lines for one specialty: running again changes nothing', run([g], facts(), save(run([g]))), []); }
  /* The words of CHECK */
  is('CHECK: 29.96 is not shown as 30, 21.29 is 21.3 everywhere, 89.96 is not shown as 90', [R.checkRule(rule('X', { ...any(30), names: ['A', 'B'] }, []), ctx([], facts({ Specialties: [sp('A', 29.96), sp('B', 21.29)] }))).left_out.map(x => x.why.slice(0, 11)), R.checkRule(rule('X', { patients_below_pct: 90 }, []), ctx([], facts({ Account: account({ patients_vs_normal_pct: 89.96 }) }))).lines[0].says.slice(0, 14)], [['is 29.9% ab', 'is 21.3% ab'], 'Bupa has 89.9%']);
  is('CHECK: chosen names that do not pass say nothing about the others', R.checkRule(rule('X', { ...any(0), names: ['C'] }, []), ctx([])).lines[0].says, 'None of the chosen specialties is above its target.');
  /* The form */
  const bad = (when, actions = [alert(ALL)], more) => R.problemOf(rule('X', when, actions, more), T).split('.')[0];
  is('Form: what cannot be saved', [bad({}), bad(OVER, []), bad(any('')), bad({ patients_below_pct: 101 }), bad(OVER, [alert(FOUND)]), bad(any(5), undefined, { limit_group: 'INP' }), bad(OVER, [task(MORE, ['C'])], { limit_group: 'ICU' }), bad(OVER, [task(MORE, [])]), bad(OVER, [task(MORE, ALL)]), bad(OVER, [task(MORE, ['C']), task(MORE, ['D'])]), bad(OVER, [{ ...task('Other', ALL), due_days: 1.5 }]), bad(OVER, undefined, { name: ' ' })],
    ['Tick at least one line in WHEN', 'Add at least one action or alert', 'Write how far above the target, from 0 to 1,000', 'Few patients needs a percent from 1 to 100', 'The alert is for the ones found', 'INP and ICU have no targets yet', `"${MORE}" is not for ICU`, `Choose the specialties for "${MORE}"`, `"${MORE}" cannot be for the whole account`, `"${MORE}" for Networking is there twice`, '"Due in" must be a whole number of days, from 1 to 999', 'Write a name']);
  is('Form: empty numbers from a table (null), an unknown status, too many days', [bad({ ...OVER, patients_below_pct: null, above_target_pct: null }), bad(any(null)), bad({ account_status: 'Above Tolerance' }), bad(OVER, [{ ...task('Other', ALL), due_days: 1000 }])], ['', 'Write how far above the target, from 0 to 1,000', 'Choose the status of the account', '"Due in" must be a whole number of days, from 1 to 999']);
  is('Form: every example rule can be saved', F.scenario_rules.map(r => R.problemOf(r, T)).filter(Boolean), []);
  const o = { state: 'Open', due_on: '2027-01-29', measured_by: 'Account' }, f = (x, d) => R.followUp(x, d, S, '2027-01-31');
  is('Follow-up: 2 days before, 1 day before, on the day, 2 days after', ['2027-01-27', '2027-01-28', '2027-01-29', '2027-01-31'].map(d => f(d > '2027-01-28' ? { ...o, reminder_on: '2027-01-28' } : o, d)), [[], ['Remind the team'], [], ['Escalate']]);
  is('Show again after 7 days', [6, 7, 8, 14].map(n => f({ ...o, reminder_on: 'x', escalated_on: '2027-01-31' }, E.addDays('2027-01-31', n)).length), [0, 1, 0, 1]);
  is('Suggested on Thursday: Insurance is reminded on Sunday', ['2027-01-29', '2027-01-30', '2027-01-31'].map(d => f({ state: 'Suggested', created_on: '2027-01-28' }, d).length), [0, 0, 1]);
  is('Result check after 7 days, once', [f({ state: 'Done', ended_on: '2027-01-20', measured_by: 'Account' }, '2027-01-26'), f({ state: 'Done', ended_on: '2027-01-20', measured_by: 'Account' }, '2027-01-27'), f({ state: 'Done', ended_on: '2027-01-20', measured_by: 'Account', result: 'Improved' }, '2027-01-28')], [[], ['Check the result'], []]);
  is('The month ends', [f({ state: 'Suggested', review_reminder_on: 'x' }, '2027-01-31'), f({ state: 'Suggested', review_reminder_on: 'x' }, '2027-02-01')], [[], ['Expire']]);
  is('State moves', [R.mayMove({ state: 'Suggested' }, 'Open'), R.mayMove({ state: 'Suggested' }, 'Rejected', ''), R.mayMove({ state: 'Suggested' }, 'Rejected', 'Not now'), R.mayMove({ state: 'Rejected' }, 'Open'), R.mayMove({ state: 'Done', result: 'Improved' }, 'Open')], ['', 'Write a note', '', 'Rejected cannot become Open', 'The result is already checked']);
  /* Alerts */
  const AL = F.scenario_rules.filter(r => /^SR-(0[67]|1[0-3])$/.test(r.rule_id)), st = (now, expected) => facts({ Account: account({ used_pct: 95, expected_used_pct: 105, status_now: now, expected_status: expected }) }), al = (f, raised = [], rules = AL.filter(r => r.limit_group === 'OPD')) => R.alertsToRaise({ ...ctx(rules, f), raised });
  const w = al(st(1, 2)), names = l => l.map(x => `${x.item}: ${x.basis}, ${x.status_name}`);
  is('Alerts: status now and expected', names(w), ['Bupa, AHJ: Month to date, Warning', 'Bupa, AHJ: Forecast, Over limit']);
  is('Alerts: the same again, better, worse', [al(st(1, 2), w), al(st(0, 1), w), names(al(st(2, 2), w))], [[], [], ['Bupa, AHJ: Month to date, Over limit']]);
  { const l = al(st(1, 2), [], AL), n = g => l.filter(x => x.limit_group === g); is('Alerts: INP and ICU have their own, and the message says which', [n('INP').length, n('ICU').length, n('ICU')[0].message], [2, 2, 'Bupa, AHJ, ICU: Warning. Used 95.0% of the limit.']);
    is('Alerts: an alert of OPD does not stop the one of INP', al(st(1, 2), n('OPD'), AL).length, 4); }
  is('Alerts: data is late', al({ stop: 'Data is late' }), []);
  is('Alerts: two rules say the same, one alert', al(facts(), [], [X, rule('Y', OVER, [alert(ALL)])]).length, 1);
  { const few = (id, p) => rule(id, { patients_below_pct: p }, [alert(ALL)]); is('Alerts: two rules about few patients, one alert', al(facts({ Account: account({ patients_vs_normal_pct: 80 }) }), [], [few('P', 90), few('Q', 85)]).length, 1); }
  /* A direct number in place of the target: the average of the specialty or doctor */
  { const n = (average_from, names = []) => ({ look_at: 'Specialty', average_from, names }), av = (item, average, more = {}) => ({ ...sp(item, -20), average, counted: average * 50, target_today: 1875, ...more });
    const f = facts({ Specialties: [av('Cardiology', 1300), av('Dermatology', 1299.6), av('Pediatrics', 2000, { patients: 9 }), av('Orthopedics', 1500, { target_today: null, above_target_pct: null, above_target_amount: null })] });
    is('Average: just below no, exactly yes, just above yes', [1299.99, 1300, 1300.01].map(v => on(n(1300), facts({ Specialties: [av('Cardiology', v)] }))), [false, true, true]);
    is('Average: found also below or without a target, too few patients never, the largest amount first', R.checkRule(rule('X', n(1300), []), ctx([], f)).found.map(x => x.item), ['Orthopedics', 'Cardiology']);
    is('Average: why a chosen name is left out', R.checkRule(rule('X', n(1300, ['Dermatology', 'Pediatrics']), []), ctx([], f)).left_out.map(x => x.item + ' ' + x.why), ['Dermatology averages 1,299, less than 1,300', 'Pediatrics has 9 patients, fewer than 10']);
    is('Average: in words', R.sayWhen(rule('X', n(1300, ['Cardiology']), [])), ['Cardiology averages SAR 1,300 or more a patient']);
    const r = rule('X', n(1300, ['Cardiology']), [task(REV, FOUND, 'OPD Coordinators', WAIT), alert(FOUND)]), ch = run([r], f), al = R.alertsToRaise(ctx([r], f));
    is('Average: one task and one alert, and both say the number', [show(ch), /starts at an average of SAR 1,300/.test(ch[0].task.reason), al.map(x => x.event + ': ' + x.message)], [[`Suggest: ${REV} · Cardiology · OPD Coordinators`], true, ['Average: Cardiology: Average SAR 1,300 a patient, from 50 patients. The rule starts at 1,300.']]);
    is('Average: the message row', R.messageRows({ alerts: al, changes: [], factsFor: () => f }).map(x => [x.average, x.compared_with, x.compared_amount]), [[1300, 'Target', 1875]]);
    is('A doctor by an average', on({ look_at: 'Doctor', average_from: 1000 }), true); }
  const dz = rule('D', { look_at: 'Doctor', above_target_pct: 0 }, [alert(FOUND)]), found = al(facts(), [], [rule('S', any(0), [alert(FOUND)]), dz]);
  is('Alerts: all found, no amounts in the message, and the doctor by name', [found.map(x => x.item), found.some(x => /SAR/.test(x.message)), found.some(x => /^Dr Z: /.test(x.message))], [['A', 'B', 'D', 'Dr Z'], false, true]);
  is('A rule that ends in an alert makes no task', R.tasksOf(AL[0], ctx([], st(3, 3))), []);
  /* The one message of a run */
  { const review = rule('E', { look_at: 'Doctor', above_target_pct: 20 }, [task('Review of requested services', FOUND, 'Medical Audit and Insurance')]), l = [X, review, dz], f = facts(), rows = R.messageRows({ alerts: al(f, [], l), changes: run(l), factsFor: () => f });
    is('Message: three parts in their order', rows.map(x => `${x.part}: ${x.where}`), ['Alerts: Bupa, AHJ', 'Alerts: Dr Z, A', 'Sent to the teams: C, D', 'Waits for your approval: B', 'Waits for your approval: A', 'Waits for your approval: Dr Z, A']);
    is('Message: the account and a list against the limit, a specialty against its target', [0, 2, 3].map(i => [rows[i].compared_with, rows[i].compared_amount, rows[i].average, rows[i].over_under]), [['Limit', 1150, 1225, 60000], ['Limit', 1150, 1225, 60000], ['Target', 900, 1000, 1000]]);
    is('Message: nothing new, no rows', R.messageRows({ alerts: [], changes: run([X], f, saved), factsFor: () => f }), []); }
  const dr = [{ item: 'P', patients: 20, plus_minus: 5 }, { item: 'Q', patients: 20, plus_minus: 9 }, { item: 'R', patients: 9, plus_minus: 90 }, { item: 'T', patients: 20, plus_minus: -1 }]; is('What drives the gap: above target, largest first', E.drivers(dr, S).map(x => x.item), ['Q', 'P']);
}

/* ---------- 5. The input checks: just below, on, and just above each limit ---------- */
{
  const fine = l => l.map(x => x === ''), set = (key, l) => fine(l.map(v => C.problemOfSetting(key, v, key)));
  is('Settings: every first value is fine', F.settings.filter(x => C.problemOfSetting(x[0], x[3], x[1])).map(x => x[0]), []);
  is('Settings: 1 to 28 days, whole', set('pace_days', [0, 1, 28, 29, 2.5, '', 'x']), [false, true, true, false, false, false, false]);
  is('Settings: 1 to 100 percent', set('on_hold_fall', [0.9, 1, 12.5, 100, 100.1]), [false, true, true, true, false]);
  is('Settings: 1 to 31 days, 1 to 24 hours, 1 to 90 days, 1 to 5 times, 1 to 50 rows, 1 to 12 months', ['remind_days_before', 'late_after_hours', 'rule_end_warning', 'retry_load', 'top_number', 'history_months'].map((k, i) => set(k, [0, 1, [31, 24, 90, 5, 50, 12][i], [32, 25, 91, 6, 51, 13][i]])), Array(6).fill([false, true, true, false]));
  is('Settings: patients are whole, without a maximum', set('min_patients_row', [0, 1, 50.5, 9999]), [false, true, false, true]);
  is('Settings: an amount is above 0. Only the review amount can be empty', [set('medication_price', [0, 0.01, 500, '']), set('patient_review_amount', ['', 0, 3000])], [[false, true, true, false], [true, false, true]]);
  is('Settings: load times', set('load_times', ['06:00, 12:00', '6:00', '24:00', '12:00, 06:00', '06:00, 06:00']), [true, false, false, false, false]);
  /* Limit rules. Today is 27 January */
  const today = '2027-01-27', L = (more = {}) => ({ rule_id: 'LR-04', ...F.limit_rules[0], ...more }), old = L(), lr = (r, o = {}) => C.problemOfLimitRule(r, { rules: [old], today, ...o }), add = (more, rules = []) => lr(L({ rule_id: '', ...more }), { rules });
  is('Limit rule: Warning 1 to 100, Over limit to 200, Above tolerance to 300, busy day 101 to 1,000', [[0, 100], [101, 110], [100, 200], [100, 201]].map(([warning_from, over_from]) => add({ warning_from, over_from, tolerance_from: 300 }) === '').concat([300, 301, 100, ''].map(tolerance_from => add({ tolerance_from }) === ''), [100, 101, 1000, 1001].map(busy_day_above => add({ busy_day_above }) === '')), [false, false, true, false, true, false, false, true, false, true, true, false]);
  is('Limit rule: a closed month is refused, day 1 of this month is fine when no rule covers it', ['2026-12-31', '2027-01-01', '2027-02-01'].map(valid_from => add({ valid_from }) === ''), [false, true, true]);
  is('Limit rule: two rules for one day, also on the last day', ['2027-01-31', '2027-02-01'].map(valid_from => add({ valid_from }, [L({ valid_to: '2027-01-31' })]) === ''), [false, true]);
  is('Running rule: a new number needs a date, today or later', ['', '2027-01-26', '2027-01-27', '2027-02-01'].map(from => lr(L({ limit_amount: 1200 }), { old, from }) === ''), [false, false, true, true]);
  is('Running rule: 1150.00 is no change. Its first day and its group stay', [lr(L({ limit_amount: '1150.00' }), { old }) === '', lr(L({ valid_from: '2027-01-02' }), { old }) === '', lr(L({ limit_group: 'INP' }), { old }) === ''], [true, false, false]);
  is('Running rule: it can end yesterday, not earlier', ['2027-01-25', '2027-01-26'].map(valid_to => lr(L({ valid_to }), { old }) === ''), [false, true]);
  is('A rule that ended cannot change. A rule that has not started can', [[L({ valid_to: '2027-01-26' })], [L({ valid_from: '2027-02-01' })]].map(([o]) => lr({ ...o, limit_amount: 1200 }, { old: o, rules: [o] }) === ''), [false, true]);
  { const w = C.limitRuleRows(L({ limit_amount: 1200 }), { today, old, from: '2027-02-01' }), rules = [w.change, { ...w.add, rule_id: 'LR-08' }], on = d => E.limitRule(rules, 'OPD', d).limit_amount;
    is('Running rule: the old one ends the day before, past days keep their limit', [w.change.valid_to, w.change.limit_amount, w.add.valid_from, on('2027-01-26'), on('2027-01-31'), on('2027-02-01')], ['2027-01-31', 1150, '2027-02-01', 1150, 1150, 1200]); }
  is('Only a new last day: the same rule, no second one', Object.keys(C.limitRuleRows(L({ valid_to: '2027-02-05' }), { today, old })), ['change']);
  /* Exclusion codes */
  const row = code('DEMO-1', 'MRI', 'INP ICU'), ex = more => C.problemOfExclusion({ ...code('DEMO-2', 'MRI', 'INP'), ...more }, { codes: [row] }) === '';
  is('Exclusion: insurer, code, name and category are needed', [ex({}), ex({ insurer: '' }), ex({ service_code: ' ' }), ex({ service_name: '' }), ex({ category: '' })], [true, false, false, false, false]);
  is('Exclusion: a code has up to 50 characters, a name up to 200', [ex({ service_code: 'X'.repeat(50) }), ex({ service_code: 'X'.repeat(51) }), ex({ service_name: 'X'.repeat(200) }), ex({ service_name: 'X'.repeat(201) })], [true, false, true, false]);
  is('Exclusion: only Yes or No. "Confirm" and empty are refused', ['Yes', 'No', false, 'Confirm', '', undefined].map(excluded_opd => ex({ excluded_opd })), [true, true, true, false, false, false]);
  is('Exclusion: the same code twice, also in small letters. Another insurer is fine, and the row itself can be saved again', [ex({ service_code: 'demo-1 ' }), ex({ service_code: 'DEMO-1', insurer: 'DEMO insurer' }), C.problemOfExclusion(row, { codes: [row], old: row }) === ''], [false, true, true]);
  /* Names, addresses, dates, two people */
  is('Action: the same name with other spaces or letters is the same', ['Review specialty charge', ' review  SPECIALTY charge ', 'Rest', 'Call the patients'].map(n => C.problemOfAction(n, F.action_types) === ''), [false, false, false, true]);
  const team = (team_name, address = 'a@b.test', manager = 'M') => C.problemOfTeam({ team_name, address, manager }, F.teams) === '';
  is('Team: name, address and manager', [team('crm '), team('Contact  Center'), team('A, B'), team('Home Care', ''), team('Home Care', 'a@b.test', ' '), team('Home Care')], [false, false, false, false, false, true]);
  is('Address: an email, or a link', ['a@b.test', 'first.last@mail.b.test', 'a@b', 'a b@c.test', 'a@b.test, c@d.test', 'https://teams.example.test/l/channel', 'http://x.test', 'Teams chat'].map(C.isAddress), [true, true, false, false, false, true, false, false]);
  is('Due date: yesterday no, today yes', ['', '2027-01-26', today].map(d => C.problemOfDue(d, today) === ''), [false, false, true]);
  is('Two people: the second save is stopped', [C.savedByOther('v1', { changed_at: 'v1', changed_by: 'B' }), C.savedByOther('v1', { changed_at: 'v2', changed_by: 'Admin B' }).slice(0, 13), C.savedByOther(undefined, undefined)], ['', 'Admin B saved', '']);
  const T = { action_types: F.action_types, teams: F.teams, rules: F.scenario_rules }, sr = F.scenario_rules[0];
  is('Scenario rule: two rules cannot have the same name, the rule itself can be saved again', [R.problemOf(sr, T), R.problemOf({ ...sr, rule_id: 'SR-99', name: ' over limit:  MOVE campaigns' }, T), R.problemOf({ ...sr, rule_id: 'SR-99', name: 'Another name' }, T)], ['', 'SR-01 has this name already.', '']);
  is('Scenario rule: above target 0 to 1,000', [-1, 0, 1000, 1001].map(above_target_pct => R.problemOf({ ...sr, above_target_pct }, T) === ''), [false, true, true, false]);
  const amt = (average_from, above_target_pct = '') => R.problemOf({ ...sr, above_target_pct, average_from }, T);
  is('Scenario rule: average in SAR, whole, 1 to 100,000', [0, 1, 1300, 1300.5, 100000, 100001].map(v => amt(v) === ''), [false, true, true, false, true, false]);
  is('Scenario rule: the percent or the average, never both and never none', [amt(1300, 10), /how far above/.test(amt(''))], ['Choose one: above its target, or an average in SAR.', true]);
}

/* ---------- 6. The columns of Dotcare (columns.js). Invented lines ---------- */
{
  const T = fs.readFileSync(path.join(__dirname, 'tables.csv'), 'utf8').replace(/^\ufeff/, '').trim().split(/\r?\n/).slice(1).map(x => x.split(','));
  const m = (kind, source_value, maps_to) => ({ kind, source_value, maps_to }), map = [m('Visit class', 'DEMO OPD', 'OPD'), m('Visit class', 'DEMO ER', 'ER'), m('Visit class', 'DEMO IN', 'Inpatient'), m('Room class', 'ICU', 'ICU'), m('Room class', 'DEMO WARD', 'INP'), m('Hospital', '7', 'AHJ'),
    ...[...new Set(all.map(l => l.specialty))].filter(Boolean).map(x => m('Specialty', x, x))];
  const base = Object.fromEntries(K.COLUMNS.map(x => [x.from, null])), load = { load_id: 'LD-1', loaded_on: '2027-01-26' };
  const api = o => ({ ...base, VisitID: 1, PatientCode: 'DEMO-P1', VisitDate: '2027-01-01T08:00:00', ServiceDate: '2027-01-05T09:30:00', ContractorEnName: 'BUPA', EntityID: 7, VisitClassification: 'DEMO OPD', Mainevisit: 'Orthopedics', VisitDoctorName: 'DR01', AdmittedDoctorEnName: 'DR02', ProductCode: 'DEMO-L01', ServiceEnName: 'Lab', ProductClassification: 'LAB Services', Quantity: 1, UnitPrice: 100, CompanyShare: 90, ...o });
  const line = o => K.toLine(K.fromApi(api(o), load), map, S), inp = o => line({ VisitClassification: 'DEMO IN', RoomClassEnName: 'DEMO WARD', ...o });
  is('Columns: the table Service Line has the same columns, in the same order', T.filter(x => x[0] === 'Service Line').map(x => x[4]), ['line_key', 'load_id', 'loaded_on', ...K.COLUMNS.map(x => x.name)]);
  is('Columns: OPD, ER, INP, ICU, and an unknown room waits', [line({}), line({ VisitClassification: 'DEMO ER' }), inp({}), inp({ RoomClassEnName: 'ICU' }), inp({ RoomClassEnName: 'DEMO unknown' })].map(l => l.department), ['OPD', 'ER', 'INP', 'ICU', '']);
  is('Change 6: a room class with an empty Counts for does not count', (o => [o.lines.length, o.waiting.length])(E.prepare(['IMCU', 'NURSERY', 'ISOLATION'].map((RoomClassEnName, i) => K.toLine(K.fromApi(api({ ID: i + 1, VisitClassification: 'DEMO IN', RoomClassEnName }), load), [...map, m('Room class', RoomClassEnName, '')], S)), { settings: S })), [0, 3]);
  is('Columns: the month comes from the service date, not from the visit date', line({ VisitDate: '2026-12-30T10:00:00', ServiceDate: '2027-01-02T00:13:02.063' }).service_date, '2027-01-02');
  const nights = (...l) => E.totals(E.prepare(l, { settings: S }).lines, 'INP').count;
  const room = o => inp({ ServiceEnName: 'Accommodation', ...o }), units = (...l) => E.prepare(l, { settings: S }).lines.filter(x => x.night).map(x => x.department);
  is('Change 5: a room line is a night only with an amount', [-0.01, 0, 0.01].map(CompanyShare => nights(room({ ID: 1, CompanyShare }))), [0, 0, 1]);
  is('Change 5: quantity 3 with amount 0 is no night', nights(room({ ID: 1, Quantity: 3, CompanyShare: 0 })), 0);
  is('Change 5: the last charged room line decides the unit', units(room({ ID: 1, CompanyShare: 600, ServiceDate: '2027-01-05T08:00:00' }), room({ ID: 2, CompanyShare: 0, RoomClassEnName: 'ICU', ServiceDate: '2027-01-05T20:00:00' })), ['INP']);
  is('Columns: a lab line and 10 ampoules give no night', nights(inp({ ID: 1 }), inp({ ID: 2, ProductClassification: 'Medication', Quantity: 10 })), 0);
  is('Columns: a room line with quantity 3 gives 3 nights', nights(inp({ ID: 1, ServiceEnName: 'Accommodation', Quantity: 3 })), 3);
  is('Columns: without the category of a room night there are no nights', E.prepare([K.toLine(K.fromApi(api({ VisitClassification: 'DEMO IN', RoomClassEnName: 'ICU', ServiceEnName: 'Accommodation' }), load), map, { ...S, room_service: '' })], { settings: S }).lines[0].night, 0);
  is('Columns: the doctor of the visit in OPD and ER, the admitted doctor in INP and ICU', [line({}), line({ VisitClassification: 'DEMO ER' }), inp({}), inp({ RoomClassEnName: 'ICU' })].map(l => l.doctor), ['DR01', 'DR01', 'DR02', 'DR02']);
  is('Columns: a package only in INP and ICU', [line({ ProductClassification: 'Packages' }), inp({ ProductClassification: 'Packages' }), inp({ ServicePackageID: 7 })].map(l => l.package_code), ['', 'DEMO-L01', '']);
  let e = ''; try { const x = api({}); delete x.CompanyShare; K.fromApi(x, load); } catch (q) { e = q.message; } is('Columns: a missing column stops the load', e, 'Dotcare did not send: CompanyShare');
  is('Columns: no personal column is saved', K.COLUMNS.filter(x => /EnName$/.test(x.from) && /Patient|Reserved/.test(x.from) || /Insurance|Identification|Policy/.test(x.from)).length, 0);
  /* The small test set, written with the column names of Dotcare, gives the same figures. One-day cases need a column that is not known yet, so INP is left out */
  const back = l => api({ ID: l.i, VisitID: l.visit_id, PatientCode: l.patient_id, ServiceDate: l.service_date + 'T10:00:00', ContractorEnName: l.contractor, VisitClassification: 'DEMO ' + l.department, Mainevisit: l.specialty, VisitDoctorName: l.doctor, ProductCode: l.service_code, ServiceEnName: l.service_name, ProductClassification: l.category, Quantity: l.quantity, UnitPrice: l.unit_price, CompanyShare: l.company_share });
  const set = two.lines.map((l, i) => ({ ...l, i })).filter(l => ['OPD', 'ER'].includes(l.department) && l.line_status !== 'Cancelled').map(l => K.toLine(K.fromApi(back(l), load), map, S)), x = calculate(set, '2027-01-26');
  is('Columns: the same patients, charge and items not in the limit as the test set', [x.OPD.count, x.OPD.counted, x.OPD.excluded], [b.OPD.count, b.OPD.counted, b.OPD.excluded]);
  const tg = c => c.targets.rows.map(r => [r.path, r.target_today, r.normal_average].join()); is('Columns: the same targets and normal averages', tg(x), tg(b));

  /* Every column on a card is a column of a table */
  const has = new Set(T.map(x => x[0] + '.' + x[4]));
  is('Columns: each column of Service Line has a use', K.COLUMNS.filter(x => !x.use).length, 0);
  is('Columns: the columns that the calculation reads are in the table', ['patient_id', 'visit_id', 'service_at', 'company_share', 'specialty', 'visit_doctor', 'admitted_doctor', 'category', 'unit_price', 'quantity'].every(x => has.has('Service Line.' + x)), true);
}

/* ---------- 7. The monthly trend ---------- */
{
  const l = (patient_id, service_date, company_share, o) => ({ patient_id, visit_id: patient_id + service_date, service_date, department: 'OPD', specialty: 'Orthopedics', doctor: 'A', service_code: 'X', category: 'C', quantity: 1, unit_price: 1, company_share, line_status: 'Active', ...o });
  const lines = E.prepare([l('P1', '2026-10-05', 1000), l('P1', '2026-12-05', 1000), l('P1', '2026-12-09', 400), l('P2', '2026-12-09', 600), l('P1', '2026-12-06', 9000, { specialty: 'Cardiology' })], { settings: S }).lines, ms = ['2026-10', '2026-11', '2026-12'], t = E.trend(lines, 'specialty', 'Orthopedics', ms);
  is('Trend: average of each month, and no figure for a month without patients', t.map(x => x.average), [1000, null, 1000]);
  is('Trend: a patient of two months counts in each', t.map(x => x.patients), [1, 0, 2]);
  const h = E.history(ms.flatMap(m => E.monthlyResult(lines, m))).get('OPD' + E.PATH + 'Orthopedics'), sum = k => t.reduce((s, x) => s + x[k], 0);
  is('Trend: the months together are the normal average', sum('counted') / sum('patients'), h.counted / h.patients);
}

{
  const line = (service_date, company_share, more) => ({ patient_id: 'P1', visit_id: 'V1', service_date, department: 'INP', specialty: 'Surgery', service_code: 'DEMO-L01', category: 'Lab', quantity: 1, unit_price: 1, company_share, ...more });
  const room = (date, amount) => line(date, amount, { room: true }), groups = (...lines) => E.prepare(lines, { settings: S }).lines.map(l => l.group);
  is('One-day case: no package and no room line', groups(line('2027-01-08', 200)), ['DAY']);
  is('One-day case: a room line with amount 0', groups(line('2027-01-08', 200), room('2027-01-08', 0)), ['DAY', 'DAY']);
  is('One charged night: the visit is a stay', groups(line('2027-01-08', 200), room('2027-01-08', 0.01)), ['INP', 'INP']);
  is('The charged night is in the month before', groups(room('2026-12-31', 600), line('2027-01-01', 200)), ['INP', 'INP']);
  /* Change 3: the package covers its own days. Only a separate charged day is in the night limit */
  const pk = (date, more) => line(date, 9000, { package_code: 'DEMO-P01', ...more }), sum = (...lines) => { const o = E.prepare(lines, { settings: S }).lines, f = g => o.filter(l => l.group === g).reduce((t, l) => t + l.amount, 0); return [f('PKG'), f('INP') + f('ICU'), o.filter(l => l.night).length]; };
  const D4 = '2027-01-04', D5 = '2027-01-05', D6 = '2027-01-06', D7 = '2027-01-07', inside = [pk(D4), room(D4, 0), line(D4, 400)];
  is('Package: laboratory on a package day is in the package, the extra night is not', sum(...inside, room(D6, 600), line(D6, 900)), [9400, 1500, 1]);
  is('Package: the order of the lines makes no difference', sum(line(D6, 900), room(D6, 600), ...inside), [9400, 1500, 1]);
  is('Package: no charged night, all in the package', sum(...inside), [9400, 0, 0]);
  is('Package: no room line at all', sum(pk(D4), line(D4, 300)), [9300, 0, 0]);
  is('Package: discharge day after the package', sum(...inside, line(D5, 150)), [9550, 0, 0]);
  is('Package: discharge day after the extra night', sum(...inside, room(D6, 600), line(D7, 150)), [9400, 750, 1]);
  is('Package: a day without a room line follows the day before', sum(...inside, line(D5, 100), room(D6, 600)), [9500, 600, 1]);
  is('Package: a service before the first known date', sum(line('2027-01-03', 50), ...inside, room(D6, 600)), [9450, 600, 1]);
  is('Package: charged night on the date of the package line', sum(pk(D4), room(D4, 600), line(D4, 300)), [9000, 900, 1]);
  is('Package: rooms 0 and charged on one date, the charged one decides', sum(pk(D4), room(D6, 600), room(D6, 0), line(D6, 300)), [9000, 900, 1]);
  is('Package: night first, package after it', sum(room(D4, 600), line(D4, 200), pk(D5), room(D5, 0), line(D5, 400)), [9400, 800, 1]);
  is('Package: one room line of 2 charged nights', sum(...inside, line(D6, 1200, { room: true, quantity: 2 }), line(D7, 100)), [9400, 1300, 2]);
  is('Package: a credit on the room does not make a package day', sum(...inside, room(D6, 600), line(D7, -50, { room: true, quantity: -1 }), line(D7, 100)), [9400, 650, 1]);
  is('Package: December package, January night, one call', sum(pk('2026-12-30'), room('2026-12-30', 0), line('2026-12-30', 400), room('2027-01-01', 600), line('2027-01-01', 900)), [9400, 1500, 1]);
  is('Package: ICU', sum(...inside.map(l => ({ ...l, department: 'ICU' })), room(D6, 600), line(D6, 900)), [9400, 1500, 1]);
  is('Package: exclusions only on the extra days', (o => [o.filter(l => l.reason && l.group === 'INP').map(l => l.service_date)])(E.prepare([pk(D4), room(D4, 0), line(D4, 501, { category: 'Medication', unit_price: 500.01 }), room(D6, 600), line(D6, 501, { category: 'Medication', unit_price: 500.01 })], { settings: S }).lines), [[D6]]);
  is('Package: an extra night that waits still ends the package days', (o => [o.lines.map(l => l.group), o.waiting.length])(E.prepare([pk(D4), room(D4, 0), room(D6, 600), line(D6, 300)].map((l, i) => i === 2 ? { ...l, department: '' } : l), { settings: S })), [['PKG', 'PKG', 'INP'], 1]);
  is('Package: an ER line of the same visit does not change', groups(...inside, line(D4, 70, { department: 'ER' })).pop(), 'OPD');
  /* Change 6: rooms that wait for the insurer. No night, no amount, and the amount can be seen */
  const wait = o => E.prepare(o, { settings: S }), hold = 'Waiting for the insurer', w = wait([room(D4, 600), line(D4, 100), room(D5, 700), line(D5, 200)].map((l, i) => i > 1 ? { ...l, department: hold } : l));
  is('Room that waits: its night and its amounts are out', [w.lines.reduce((t, l) => t + l.amount, 0), w.lines.filter(l => l.night).length, w.waiting.reduce((t, l) => t + l.amount, 0)], [700, 1, 900]);
  is('A package visit is never a one-day case', groups(line('2027-01-08', 200), line('2027-01-08', 7000, { package_code: 'DEMO-P01' })), ['PKG', 'PKG']);
}

/* ---------- 8. The six fixed rules ---------- */
{
  const X = require('./fixed-rules.js'), all = X.first().map(r => ({ ...r, on: true })), lim = { OPD: { ...OPD, min_count: 1 }, INP: F.limit_rules[1], ICU: F.limit_rules[2] };
  let v = 0; const l = (patient_id, service_date, company_share, o) => ({ patient_id, visit_id: 'V' + ++v, contractor: 'Bupa', service_date, department: 'OPD', specialty: 'Cardiology', doctor: 'A', service_code: 'DEMO-X', category: 'C', quantity: 1, unit_price: 1, company_share, ...o });
  const go = (lines, o = {}) => X.run({ lines: E.prepare(lines, { settings: S, codes: [code('DEMO-H01', 'Chemotherapy', 'OPD ER')] }).lines, today: '2027-01-20', rows: all, limits: lim, settings: S, ...o });
  const ids = (lines, o) => go(lines, o).map(t => t.rule_id), set = (id, o) => all.map(r => r.rule_id === id ? { ...r, ...o } : r), only = id => all.map(r => ({ ...r, on: r.rule_id === id }));
  const J = '2027-01-03', J2 = '2027-01-12';
  is('Fixed rules: first rows can be saved, three are on', [X.first().map(X.check).join(''), X.first().filter(r => r.on).map(r => r.rule_id)], ['', ['FR-1', 'FR-2', 'FR-3']]);
  is('Fixed rules: numbers before, on and after the edge', [1, 2, 20, 21, 2.5, '', '3'].map(number_1 => !X.check({ ...all[0], number_1 })), [false, true, true, false, false, false, false]);
  is('Fixed rules: a doctor, a follow-up and HR always need approval', [X.check({ ...all[0], approval: false }), X.check({ ...all[4], approval: false }), X.check({ ...all[1], approval: false, send_to: 'HR' }), X.check({ ...all[1], approval: false })].map(Boolean), [true, true, true, false]);
  is('Fixed rules: a wrong number stops the run', (() => { try { go([], { rows: set('FR-1', { number_1: 0 }) }); return ''; } catch (e) { return e.message; } })(), 'Same specialty twice: Visits must be a whole number from 2 to 20.');
  is('FR-1: two visits', ids([l('P1', J, 10), l('P1', J2, 10)]), ['FR-1']);
  is('FR-1: one visit with two lines', ids([l('P1', J, 10, { visit_id: 'Z' }), l('P1', J, 10, { visit_id: 'Z' })]), []);
  is('FR-1: not two specialties, not ER, not last month, not tomorrow', [[l('P1', J, 10), l('P1', J2, 10, { specialty: 'ENT' })], [l('P1', J, 10), l('P1', J2, 10, { department: 'ER' })], [l('P1', '2026-12-30', 10), l('P1', J, 10)], [l('P1', J, 10), l('P1', '2027-01-21', 10)]].map(x => ids(x)), [[], [], [], []]);
  is('FR-1: a visit with only chemotherapy does not count', ids([l('P1', J, 10), l('P1', J2, 10, { service_code: 'DEMO-H01' })]), []);
  is('FR-1: the user changes 2 to 3', [2, 3].map(n => ids([l('P1', J, 10), l('P1', J2, 10), l('P1', J2, 10)], { rows: set('FR-1', { number_1: n + 1 }) }).length), [1, 0]);
  const past = (n, amount, specialty = 'Cardiology') => Array.from({ length: n }, (_, i) => l('H' + i, '2026-1' + i % 3 + '-05', amount, { specialty })), five = a => Array.from({ length: 5 }, (_, i) => l('N' + i, J, a));
  is('FR-2: 1,100 is not above 10%, 1,101 is', [1100, 1101].map(a => ids([...past(30, 1000), ...five(a)], { rows: only('FR-2') })), [[], ['FR-2']]);
  is('FR-2: 4 patients, or a short history', [ids([...past(30, 1000), ...five(2000).slice(1)], { rows: only('FR-2') }), ids([...past(9, 1000), ...five(2000)], { rows: only('FR-2') })], [[], []]);
  /* 200 patients × 1,150 = 230,000, and 360,000 counted: loss 130,000 */
  const loss = [...past(30, 500, 'Dermatology'), ...past(30, 1150, 'ENT'), ...Array.from({ length: 200 }, (_, i) => l('N' + i, J, 1800))], open = { rows: only('FR-3'), campaigns_open: new Map([['Dermatology', true], ['ENT', true], ['Cardiology', false]]) };
  is('FR-3: loss 130,000 and average 500 need 200 patients. A specialty at 1,150 gives no number', go(loss, open).map(t => [t.loss, t.choices.map(c => [c.specialty, c.patients_needed])]), [[130000, [['Dermatology', 200]]]]);
  is('FR-3: exactly 100% makes no task', ids(five(1150), { rows: only('FR-3') }), []);
  is('FR-3: fewer patients than the minimum of the limit rule', ids(five(1800), { rows: only('FR-3'), limits: { ...lim, OPD } }), []);
  const three = ['A', 'B', 'C'].map(specialty => l('P1', J, 10, { specialty }));
  is('FR-4: 2 and 3 specialties', [ids(three.slice(1)), ids(three)], [[], ['FR-4']]);
  const stay = (from, nights, amount, o) => Array.from({ length: nights }, (_, i) => l('P9', E.addDays(from, i), amount, { visit_id: 'S', department: 'INP', room: true, doctor: 'DR02', ...o }));
  is('FR-5: exactly the limit, one cent above, and one night', [stay('2027-01-04', 3, 5000), stay('2027-01-04', 3, 5000.01), stay('2027-01-04', 1, 9000)].map(x => ids(x)), [[], ['FR-5'], []]);
  is('FR-5: INP and ICU above the limit, one task', go([...stay('2027-01-04', 2, 6000), ...stay('2027-01-06', 2, 7000, { department: 'ICU' })]).map(t => [t.rule_id, t.units.map(u => u.unit), t.nights]), [['FR-5', ['INP', 'ICU'], 4]]);
  is('FR-5: excluded services do not count', ids([...stay('2027-01-04', 2, 5000), l('P9', '2027-01-04', 900, { visit_id: 'S', department: 'INP', category: 'Medication', unit_price: 500.01 })]), []);
  is('FR-6: 6 nights, 7 nights, 7 nights and discharged', [stay('2027-01-04', 6, 6000), stay('2027-01-04', 7, 6000), stay('2027-01-04', 7, 6000, { discharge_date: '2027-01-11' })].map(x => ids(x)), [['FR-5'], ['FR-6'], ['FR-5']]);
  is('FR-6: a long stay under the limit makes no task', ids(stay('2027-01-04', 10, 4000)), []);
  is('FR-6: nights of December count, a stay that ended in December does not', [ids(stay('2026-12-28', 7, 6000)), ids(stay('2026-12-20', 7, 6000))], [['FR-6'], []]);
  is('FR-6 on and FR-5 off: only the long stay', [6, 7].map(n => ids(stay('2027-01-04', n, 6000), { rows: only('FR-6') })), [[], ['FR-6']]);
  const t = go([l('P1', J, 10), l('P1', J2, 10)]);
  is('One task a month for each item', ids([l('P1', J, 10), l('P1', J2, 10)], { saved: new Set(t.map(x => x.key)) }), []);
  is('A task waits for Insurance', [t[0].state, t[0].send_to], ['Suggested', 'Contact Center']);
  is('All rules off: no task', go(loss, { rows: all.map(r => ({ ...r, on: false })) }), []);
}

/* ---------- the report ---------- */
module.exports = { a, b, list, calculate, S, codes, accounts, all };
if (require.main === module) {
  console.log(`${ok} of ${ok + bad.length} checks are right`); bad.forEach(x => console.log('  WRONG  ' + x));
  process.exitCode = bad.length ? 1 : 0;
}
