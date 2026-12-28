/* Runs the scenarios of reference/RULES.md on the present code/rules.js. Invented figures only: Insurer A, limit 1,000.
   Run: node code/test-scenarios.js   A scenario that the present code cannot run yet is printed as NOT RUN. */
'use strict';
const p = require('path').join(__dirname, '/'), E = require(p + 'engine.js'), R = require(p + 'rules.js'), F = require(p + 'first-rows.js'), S = F.settings_values();
let bad = 0, n = 0; const is = (id, got, want) => { n++; const ok = JSON.stringify(got) === JSON.stringify(want); if (!ok) bad++; console.log(`${ok ? 'ok   ' : 'DIFF '} ${id} ${JSON.stringify(got)}${ok ? '' : '\n      want ' + JSON.stringify(want)}`); };
const LIMIT = { ...F.limit_rules[0], limit_amount: 1000 };
const row = (item, patients, target, average, more) => ({ item, patients, average, target_today: target, above_target_pct: (average / target - 1) * 100, above_target_amount: (average - target) * patients, vs_normal_pct: null, open_to_campaigns: 1, usual_charge: average, room_new_patient: 1000 - average, ...more });
const SP = () => [row('Cardiology', 40, 1500, 2250), row('Orthopedics', 80, 1400, 1680), row('General Medicine', 180, 900, 950), row('Dermatology', 100, 600, 540), row('Eye', 10, 600, 600)];
const DR = () => [row('Dr A', 20, 1600, 2700, { specialty: 'Cardiology' }), row('Dr B', 20, 1400, 1800, { specialty: 'Cardiology' })];
const facts = ({ used = 113.85, exp = 115, count = 400, vs = 80, sp = SP(), dr = DR(), rule = LIMIT, stop = '' } = {}) => {
  const s = x => E.summary({ count, counted: E.money(count * rule.limit_amount * x / 100) }, rule), u = s(used), e = s(exp);
  if (stop || u.status === 'Not enough data') return { stop: stop || 'Not enough data' };
  return { stop: '', group: 'OPD', used: u, expected: e, limit_amount: rule.limit_amount, at_risk: true, Departments: [], Services: [], Doctors: dr, Specialties: sp,
    Account: [{ item: 'Insurer A', patients: count, used_pct: u.used_pct, expected_used_pct: e.used_pct, status_now: E.RANK[u.status], expected_status: E.RANK[e.status], patients_vs_normal_pct: vs, above_target_amount: 0 }] };
};
const W = 'Warning', OVER = 'Over limit', ONCE = 'Without approval', FIRST = 'With approval', MORE = 'Increase campaign volume', LESS = 'Decrease campaign volume', REV = 'Review specialty charge', DOC = 'Review of requested services';
const acc = (account_status, status_of = 'Now') => ({ account_status, status_of }), few = patients_below_pct => ({ patients_below_pct }), above = (look_at, above_target_pct, names = []) => ({ look_at: look_at.replace(/ies$/, 'y').replace(/s$/, ''), names, above_target_pct });
const act = (action_type, team, target, due_days, sending) => ({ kind: 'Task', action_type, team, for_whom: Array.isArray(target) ? 'Chosen specialties' : target, specialties: Array.isArray(target) ? target : [], due_days, sending });
const alert = for_whom => ({ kind: 'Alert', for_whom }), rule = (rule_id, when, actions, on = true) => ({ rule_id, name: rule_id, limit_group: 'OPD', on, account_status: '', look_at: '', names: [], above_target_pct: '', patients_below_pct: '', ...Object.assign({}, ...when), when, actions });
const FOUND = 'The ones found', ALL = 'Whole account', T0 = '2027-01-26';
const ctx = (rules, f, actions = [], today = T0, teams = F.teams) => ({ rules: [].concat(rules), actions, factsFor: () => f, settings: S, today, action_types: F.action_types, teams });
const show = l => l.map(x => `${x.change}: ${(x.task || x.action).action_type}, ${(x.task || x.action).item}`).sort(), run = (...a) => show(R.runRules(ctx(...a)).filter(x => x.change !== 'Refresh'));
const saved = l => l.filter(x => x.task).map(x => ({ ...x.task, state: x.change === 'Send' ? 'Open' : 'Suggested' }));
const al = (r, f, raised = []) => R.alertsToRaise({ ...ctx(r, f), raised }), on = (when, f) => R.checkRule(rule('X', when, []), ctx([], f)).on;
const A = rule('A', [acc(OVER), above('Specialties', 30, ['Cardiology', 'Orthopedics'])], [act(MORE, 'Networking', ['Dermatology'], 2, ONCE), act(REV, 'OPD Coordinators', FOUND, 3, FIRST), alert(ALL)]);
const sent = `Send: ${MORE}, Dermatology`, wait = x => `Suggest: ${REV}, ${x}`, change = (name, r) => SP().map(x => x.item === name ? r : x);

{ const t = SP(), d = DR(), sum = (l, k) => Math.round(l.reduce((s, x) => s + x.patients * x[k], 0)); is('data', [sum(t, 'target_today'), sum(t, 'average'), sum(d, 'target_today'), sum(d, 'average'), +facts().used.used_pct.toFixed(2)], [400000, 455400, 60000, 90000, 113.85]); }
is('S01', [run(A, facts()), al(A, facts()).map(x => x.message)], [[sent, wait('Cardiology')], ['Insurer A, OPD and ER: Over limit. Used 113.9% of the limit.']]);
is('S02', [99.996, 100].map(used => on([acc(OVER)], facts({ used }))), [false, true]);
is('S03', [1949, 1950].map(v => on([above('Specialties', 30, ['Cardiology'])], facts({ sp: change('Cardiology', row('Cardiology', 40, 1500, v)) }))), [false, true]);
const first = saved(R.runRules(ctx(A, facts())));
is('S04', [run(A, facts(), first), al(A, facts(), al(A, facts())).length], [[], 0]);
is('S05', run(A, facts({ sp: change('Cardiology', row('Cardiology', 40, 1500, 1650)) }), first), [`Expire: ${REV}, Cardiology`]);
is('S06', run(A, facts({ sp: change('Orthopedics', row('Orthopedics', 80, 1400, 1890)) })), [sent, wait('Cardiology'), wait('Orthopedics')]);
is('S07', run(rule('B', [above('Specialties', 0)], [act(REV, 'OPD Coordinators', FOUND, 3, FIRST)]), facts()), ['Cardiology', 'General Medicine', 'Orthopedics'].map(wait));
is('S08', [9, 10].map(k => on([above('Specialties', 30, ['Cardiology'])], facts({ sp: change('Cardiology', row('Cardiology', k, 1500, 2250)) }))), [false, true]);
is('S09', [49, 50].map(count => run(A, facts({ count })).length), [0, 2]);
is('S10', ['Now', 'Expected'].map(b => on([acc(OVER, b)], facts({ used: 94, exp: 104 }))), [false, true]);
is('S11', [90, 85].map(warning_from => on([acc(W)], facts({ used: 87, exp: 87, rule: { ...LIMIT, warning_from } }))), [false, true]);
is('S12', [89.9, 90, null].map(vs => on([few(90)], facts({ vs }))), [true, false, false]);
is('S13', run(rule('D', [above('Doctors', 30)], [act(DOC, 'Medical Audit and Insurance', FOUND, 3, ONCE)]), facts()), [`Suggest: ${DOC}, Dr A`]);
is('S14', al(rule('D', [above('Doctors', 30)], [alert(FOUND)]), facts()).map(x => /Dr A/.test(x.message)), [true]);
const camp = (id, type, team, sending) => rule(id, [acc(OVER)], [act(type, team, ['Dermatology'], 2, sending)]);
is('S15', run([camp('E', MORE, 'Networking', ONCE), camp('F', MORE, 'Networking', ONCE)], facts()), [sent]);
is('S16', [[ONCE, FIRST], [FIRST, ONCE]].map(([x, y]) => run([camp('E', MORE, 'Networking', x), camp('F', MORE, 'Networking', y)], facts())[0]), Array(2).fill(`Suggest: ${MORE}, Dermatology`));
is('S17', run([camp('E', MORE, 'Networking', ONCE), camp('G', LESS, 'Networking', ONCE)], facts()), [`Suggest: ${LESS}, Dermatology`, `Suggest: ${MORE}, Dermatology`]);
const old = (state, more) => [{ ...first.find(x => x.action_type === REV), state, ...more }], again = (o, today = T0) => run(rule('A', A.when, [A.actions[1]]), facts(), o, today);
is('S18', ['2027-01-20', '2027-01-19'].map(ended_on => again(old('Rejected', { ended_on })).length), [0, 1]);
is('S19', [again(old('Done', { ended_on: '2027-01-24' })).length, again(old('Done', { ended_on: '2027-01-18', result: 'Improved' })).length], [0, 1]);
is('S20', run(camp('E', MORE, 'Networking', ONCE), facts(), [{ ...first.find(x => x.action_type === MORE), state: 'Done', ended_on: '2027-01-18', result: 'No improvement' }]), [sent]);
{ const G = rule('AL', [acc(W)], [alert(ALL)]); let raised = []; is('S21', [91, 113.85, 95, 104, 121].map(used => { const x = al(G, facts({ used, exp: used }), raised); raised = raised.concat(x); return x.map(y => y.status_name).join() || '-'; }), ['Warning', 'Over limit', '-', '-', 'Above tolerance']); }
is('S22', run({ ...A, on: false }, facts(), first), [`Expire: ${REV}, Cardiology`]);
is('S23', run(A, facts({ stop: 'Data is late' }), first), []);
is('S25', run(A, facts(), [], T0, F.teams.map(t => t.team_name === 'Networking' ? { ...t, state: 'Off' } : t)), [wait('Cardiology')]);
is('S26', run(A, facts({ sp: SP().filter(x => x.item !== 'Dermatology') })), [wait('Cardiology')]);
is('S27', R.followUp({ ...first.find(x => x.state === 'Suggested') }, '2027-02-01', S, '2027-01-31').includes('Expire'), true);
{ const o = { ...first.find(x => x.state === 'Open') }; is('S31', ['2027-01-26', '2027-01-27', '2027-01-30'].map(d => R.followUp(o, d, S, '2027-01-31').join()), ['', 'Remind the team', 'Remind the team,Escalate']); }
is('S32', [108, 96].map(used => E.summary({ count: 100, counted: 1000 * used }, LIMIT).status), ['Over limit', 'Warning']);
console.log(`\n${n - bad} of ${n} as expected`); process.exit(bad ? 1 : 0);
