/* Insurance Limit Control: the scenario rules. WHEN this is true, THEN make these tasks and alerts.
   Version 3, 28 Dec 2026: the simple form. DRAFT, tested with invented data only.

   - Nothing is saved or sent here. runRules, alertsToRaise, messageRows and followUp return lists. The app saves and sends them.
   - It reads the figures of facts() in engine.js. A figure that is not known (null) never makes a line true.
   - The names are the fields of the tables Scenario rule and Rule action, reference/DATA.md, parts 4.1 and 4.2.

   A rule. An empty field = this line is not ticked. Every ticked line must be true.
     { rule_id, name, account, business_unit, limit_group, on: true | false,
       account_status: '' | 'Warning' | 'Over limit' | 'Above tolerance', status_of: 'Now' | 'Expected',
       look_at: '' | 'Specialty' | 'Doctor', names: [] (empty = any), and one of these two: above_target_pct, or average_from (an amount in SAR a patient, for example 1300),
       patients_below_pct,
       actions: [ { kind: 'Task', action_type, for_whom: 'The ones found' | 'Chosen specialties' | 'Whole account', specialties: [], team, due_days, sending: 'With approval' | 'Without approval' }
                | { kind: 'Alert', for_whom: 'The ones found' | 'Whole account' } ] }
   A task is work for a team. An alert is a line in the message to the Insurance Teams chat: no work, no due date, no approval. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make();
  else root.LimitRules = make();
}(typeof self === 'undefined' ? this : self, function () {
  'use strict';

  /* The place in this list = RANK in engine.js. So "Warning or worse" is a simple check. */
  const STATUS = ['Within limit', 'Warning', 'Over limit', 'Above tolerance'];
  const FOUND = 'The ones found', CHOSEN = 'Chosen specialties', ALL = 'Whole account';
  const GROUPS = { OPD: 'OPD and ER', INP: 'INP', ICU: 'ICU' };
  const waits = a => a.state === 'Suggested', isOpen = a => ['Open', 'Acknowledged', 'In progress'].includes(a.state);

  /* ---------- words and small helpers ---------- */
  const n0 = v => Math.round(v).toLocaleString('en-US'), many = (n, word) => `${n0(n)} ${word}${n === 1 ? '' : 's'}`;
  /* One decimal, without ".0". limit = the number of the rule: a figure below it never shows as this number, so 29.96 is not shown as 30 beside "less than 30" */
  const pct = (v, limit) => { const near = Math.round(v * 10) / 10; return (limit !== undefined && v < limit && near >= limit ? Math.floor(v * 10) / 10 : near) + '%'; };
  const empty = v => v === '' || v === null || v === undefined;                /* a table gives null for an empty number */
  /* 1.15 - 1 is 0.1499999 for a computer. Six decimals are enough. A figure that is not known stays null. */
  const exact = v => v === null || v === undefined ? null : +v.toFixed(6);
  const days = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5), addDays = (date, n) => new Date(Date.parse(date) + n * 864e5).toISOString().slice(0, 10);
  const shortName = item => item.split(',')[0];
  /* The line "Specialty or doctor" compares with its target, or with an amount that the Admin wrote */
  const byAmount = rule => !empty(rule.average_from);

  /* The WHEN part in words, one text for each ticked line */
  function sayWhen(rule) {
    const who = rule.account || 'The account', out = [], one = (rule.look_at || '').toLowerCase(), names = rule.names || [];
    if (rule.account_status) out.push(`${who} is ${rule.status_of === 'Expected' ? 'expected to be ' : ''}at ${rule.account_status}${rule.account_status === STATUS[3] ? '' : ' or worse'}`);
    if (rule.look_at) out.push(`${names.length ? (names.length > 1 ? 'any of ' : '') + names.join(', ') : 'any ' + one} ${byAmount(rule) ? `averages SAR ${n0(rule.average_from)} or more a patient` : `is ${rule.above_target_pct > 0 ? `${rule.above_target_pct}% or more above` : 'above'} its target`}`);
    if (rule.patients_below_pct) out.push(`${who} has fewer than ${rule.patients_below_pct}% of the patients of the same day last month`);
    return out;
  }

  /* ---------- 1. is the WHEN part true? ----------
     found = the specialties or doctors that pass, the largest amount above target first.
     cut = how many more passed, above the top number of System settings.
     left_out = the names that the Admin chose and that do not pass, with the reason. */
  function checkRule(rule, { factsFor, settings }) {
    const f = factsFor(rule.limit_group), out = { facts: f, stop: f.stop || '', on: false, lines: [], found: [], cut: 0, left_out: [] };
    if (f.stop) return out;
    const a = f.Account[0], who = shortName(a.item);
    if (rule.account_status) {
      const now = rule.status_of !== 'Expected', rank = now ? a.status_now : a.expected_status;
      out.lines.push({ line: 'Account', ok: rank >= STATUS.indexOf(rule.account_status), says: `${who} is ${now ? '' : 'expected to be '}${STATUS[rank]} (${pct(now ? a.used_pct : a.expected_used_pct)}).` });
    }
    if (rule.look_at) {
      const all = rule.look_at === 'Doctor' ? f.Doctors : f.Specialties, names = rule.names || [], min = settings.min_patients_row, amount = byAmount(rule), limit = +(amount ? rule.average_from : rule.above_target_pct);
      const above = x => exact(amount ? x.average : x.above_target_pct), pass = x => x.patients >= min && above(x) !== null && (limit > 0 ? above(x) >= limit : above(x) > 0);
      const over = x => amount ? (x.average - limit) * x.patients : x.above_target_amount;
      out.found = all.filter(x => (!names.length || names.includes(x.item)) && pass(x)).sort((x, y) => over(y) - over(x));
      if (!names.length) { out.cut = Math.max(0, out.found.length - settings.top_number); out.found = out.found.slice(0, settings.top_number); }      /* names that the Admin chose are never cut */
      out.left_out = names.filter(n => !out.found.some(x => x.item === n)).map(item => {
        const x = all.find(y => y.item === item);
        return { item, why: !x ? 'has no patients this month' : x.patients < min ? `has ${many(x.patients, 'patient')}, fewer than ${min}` : amount ? `averages ${n0(Math.floor(above(x)))}, less than ${n0(limit)}` : above(x) === null ? 'has no target' : above(x) > 0 ? `is ${pct(above(x), limit)} above, less than ${limit}%` : 'is not above its target' };
      });
      out.lines.push({ line: 'Specialty or doctor', ok: out.found.length > 0, says: out.found.length ? out.found.map(x => amount ? `${x.item} averages SAR ${n0(x.average)} a patient, the rule starts at ${n0(limit)}.` : `${x.item} is ${pct(x.above_target_pct)} above its target.`).join(' ') : `${names.length ? `None of the chosen ${rule.look_at === 'Doctor' ? 'doctors' : 'specialties'}` : 'No ' + rule.look_at.toLowerCase()} ${amount ? `averages SAR ${n0(limit)} or more a patient` : `is ${limit > 0 ? limit + '% or more ' : ''}above its target`}.` });
    }
    if (rule.patients_below_pct) {
      const v = exact(a.patients_vs_normal_pct);
      out.lines.push({ line: 'Few patients', ok: v !== null && v < rule.patients_below_pct, says: v === null ? 'The patients of the same day last month are not known.' : `${who} has ${pct(v, rule.patients_below_pct)} of the patients of the same day last month.` });
    }
    out.on = out.lines.length > 0 && out.lines.every(x => x.ok);
    return out;
  }

  /* ---------- 2. who is each task for? ---------- */
  const typeOf = (name, types) => types.find(t => t.action_name === name) || { action_name: name, direction: 'None', measured_by: 'Account', approval_fixed: true, campaign: false, about: ['Account', 'Specialty', 'Doctor'], groups: Object.keys(GROUPS), team_text: '' };
  /* What one task is about */
  const levelOf = (rule, a) => a.for_whom === FOUND ? rule.look_at : a.for_whom === CHOSEN ? 'Specialty' : 'Account';
  /* A task about a doctor, for HR, or about follow-ups always needs approval. An Admin cannot change that. */
  const approvalFixed = ({ action_type, team, level }, types, teams) => typeOf(action_type, types).approval_fixed || level === 'Doctor' || !!(teams.find(t => t.team_name === team) || {}).approval_fixed;
  const atOnce = (rule, a, types, teams) => a.sending === 'Without approval' && !approvalFixed({ ...a, level: levelOf(rule, a) }, types, teams);

  function reasonOf(x, level) {
    if (x.target_today === null || x.target_today === undefined) return `${x.item}: ${many(x.patients, 'patient')}, no target.`;
    const normal = x.vs_normal_pct ? ` Against its own normal: ${x.vs_normal_pct >= 0 ? '+' : '−'}${Math.abs(x.vs_normal_pct).toFixed(0)}%.` : '';
    return `${x.item} averages ${n0(x.average)} against its target today of ${n0(x.target_today)}, from ${many(x.patients, 'patient')}.${x.above_target_amount > 0 ? ` That is SAR ${n0(x.above_target_amount)} too much.` : ''}${normal}`
      + (level === 'Doctor' && x.services_above_specialty_pct > 0 ? ` ${x.services_a_patient.toFixed(1)} services a patient, ${n0(x.services_above_specialty_pct)}% above ${x.specialty}.` : '');
  }
  /* How many new patients clear the loss, when they cost what a new patient usually costs? */
  function patientsText(f, list) {
    const l = list.filter(x => x.usual_charge !== null), n = l.reduce((t, x) => t + x.patients, 0), usual = l.reduce((t, x) => t + x.usual_charge * x.patients, 0) / n;
    return f.used.loss > 0 && usual < f.limit_amount ? ` About ${n0(Math.ceil(f.used.loss / (f.limit_amount - usual)))} new patients at this charge clear the loss of SAR ${n0(f.used.loss)}.` : '';
  }

  /* All tasks that a rule wants now. taken(task) = this item already has this task.
     A task about campaigns or new patients holds a list of specialties. All others are one task for each item. */
  function tasksOf(rule, ctx, taken = () => false, only) {
    const r = checkRule(rule, ctx), { action_types: types, teams } = ctx, out = [];
    if (!r.on) return out;
    const f = r.facts, say = l => l.map(x => x.says).join(' ');
    rule.actions.forEach((a, i) => {
      const team = teams.find(t => t.team_name === a.team);
      if (a.kind === 'Alert' || only !== undefined && only !== i || !team || team.state === 'Off') return;
      const type = typeOf(a.action_type, types), level = levelOf(rule, a), isList = level === 'Specialty' && (type.campaign || type.direction === 'Increase');
      const same = { action_type: a.action_type, team: a.team, limit_group: rule.limit_group, level };
      const who = (level === 'Account' ? f.Account : a.for_whom === CHOSEN ? f.Specialties.filter(x => a.specialties.includes(x.item)) : r.found)
        .filter(x => (level !== 'Specialty' || !type.campaign || x.open_to_campaigns) && !taken({ ...same, items: [x.item] }));
      if (!who.length) return;
      const measured_by = type.measured_by === 'Item' ? level : type.measured_by, text = type.team_text || rule.name + '.';
      const task = (items, reason, measured_item) => out.push({
        ...same, items, item: items.join(', '), list: isList, reason, measured_by, measured_item, rule_id: rule.rule_id, action_line: i + 1, direction: type.direction, campaign: !!type.campaign,
        team_text: isList ? `${text} ${items.join(', ')}.` : text, escalate_to: team.manager, due_days: a.due_days, at_once: atOnce(rule, a, types, teams),
        key: [a.action_type, a.team, rule.limit_group, ...[...items].sort()].join('|')
      });
      if (isList) task(who.map(x => x.item), say(r.lines) + (type.direction === 'Increase' ? ` A new patient usually costs: ${who.map(x => `${x.item} ${x.usual_charge === null ? 'not known' : n0(x.usual_charge)}`).join(', ')}.${patientsText(f, who)}` : ''), '');
      else for (const x of who) task([x.item], level === 'Account' ? say(r.lines) : [say(a.for_whom === FOUND ? r.lines.filter(l => l.line !== 'Specialty or doctor') : r.lines), a.for_whom === FOUND && byAmount(rule) ? `The rule starts at an average of SAR ${n0(rule.average_from)}.` : '', reasonOf(x, level)].filter(Boolean).join(' '), x.item);
    });
    return out;
  }

  /* ---------- 3. not twice, not opposite ---------- */
  /* The same action, team and limit group for the same item. An open task for the whole account covers each specialty. The rule does not matter. */
  const sameTask = (a, w) => a.action_type === w.action_type && a.team === w.team && a.limit_group === w.limit_group && (a.level === 'Account' || a.items.some(x => w.items.includes(x)));
  /* Does this older task stop a new one? */
  function blocks(a, today, settings) {
    if (waits(a) || isOpen(a)) return true;
    if (a.state === 'Done' && !a.result && a.measured_by !== 'None') return true;       /* its result check is not finished */
    const answered = ['Rejected', 'Not feasible', 'Cancelled'].includes(a.state) || a.state === 'Done' && a.measured_by === 'None';
    return answered && days(a.ended_on, today) < settings.pause_days;
  }
  /* More and fewer campaigns for the same specialty */
  const isOpposite = (a, b) => a !== b && a.campaign && b.campaign && a.direction !== b.direction && b.items.some(x => a.items.includes(x));
  const oppositeOf = (a, actions, alsoSent) => actions.find(b => (waits(b) || alsoSent && isOpen(b)) && isOpposite(a, b)) || null;

  /* ---------- 4. the whole run, after a load or after a change by an Admin ----------
     Running it twice changes nothing. ctx = { rules, actions, factsFor, settings, today, action_types, teams }.
     Returns the changes in their order: Expire, Refresh, Suggest, Send. The app saves and sends them. */
  function runRules(ctx) {
    const { settings, today, action_types: types, teams } = ctx, work = ctx.actions.map(a => ({ ...a, id_ref: a })), out = [], fresh = [], active = ctx.rules.filter(r => r.on);
    const want = active.flatMap(r => tasksOf(r, ctx)), taken = t => work.some(a => sameTask(a, t) && blocks(a, today, settings));
    /* Tasks that still wait. They stay as long as one active rule wants each of their items. */
    for (const a of work) if (waits(a) && a.rule_id && !ctx.factsFor(a.limit_group).stop) {
      const mine = want.filter(w => w.level === a.level && sameTask(a, w));
      if (!a.items.every(x => mine.some(w => w.items.includes(x)))) { a.state = 'Expired'; a.ended_on = today; out.push({ change: 'Expire', action: a.id_ref, note: 'The reason is gone' }); continue; }
      /* The reason again, for exactly the items of this task. The same line of the same rule first. */
      const own = active.flatMap(r => tasksOf(r, ctx, t => !a.items.includes(t.items[0]))).filter(x => x.level === a.level && sameTask(a, x) && x.items.length === a.items.length);
      const w = own.find(x => x.rule_id === a.rule_id && x.action_line === a.action_line) || own.find(x => x.rule_id === a.rule_id) || own[0];
      if (w && (w.reason !== a.reason || w.rule_id !== a.rule_id)) out.push({ change: 'Refresh', action: a.id_ref, reason: w.reason, rule_id: w.rule_id, action_line: w.action_line });
    }
    /* New tasks. Lines with approval come first: if two rules want the same task, and one says "With approval", it waits.
       Then the whole account, because it covers each specialty. Then the first due date. So the order of the rules does not matter. */
    const lines = active.flatMap(rule => rule.actions.map((a, i) => ({ rule, i, once: a.kind !== 'Alert' && atOnce(rule, a, types, teams), part: levelOf(rule, a) === 'Account' ? 0 : 1, due: a.due_days || 0 })))
      .sort((x, y) => x.part - y.part || x.due - y.due || (x.rule.rule_id < y.rule.rule_id ? -1 : x.rule.rule_id > y.rule.rule_id ? 1 : x.i - y.i));
    for (const { rule, i } of [...lines.filter(x => !x.once), ...lines.filter(x => x.once)]) for (const w of tasksOf(rule, ctx, taken, i)) {
      const { at_once, due_days, ...task } = w, a = { ...task, state: 'Suggested', created_on: today, due_on: addDays(today, due_days) };
      work.unshift(a); fresh.unshift([a, at_once]);
    }
    /* All new tasks are known first. A task with an opposite one is never sent at once. */
    for (const [a, once] of fresh) {
      const send = once && !oppositeOf(a, work, true);
      out.push({ change: send ? 'Send' : 'Suggest', task: { ...a, state: 'Suggested' } }); if (send) a.state = 'Open';
    }
    return out;
  }

  /* ---------- 5. alerts ----------
     raised = the alerts that were already saved for the same month. The same alert comes once a month, and again only when the status is worse.
     message has no amounts and no patient IDs. A doctor shows with the name: the teams must know who it is about. */
  function alertsOf(rule, ctx) {
    const lines = rule.actions.filter(a => a.kind === 'Alert'), r = lines.length ? checkRule(rule, ctx) : { on: false }, out = [];
    if (!r.on) return out;
    const a = r.facts.Account[0], add = x => out.push({ rule_id: rule.rule_id, limit_group: rule.limit_group, basis: 'Month to date', status: 0, status_name: '', figure_pct: null, ...x });
    for (const l of lines) if (l.for_whom === ALL) {
      const place = `${a.item}, ${GROUPS[rule.limit_group]}: `, now = rule.status_of !== 'Expected', status = now ? a.status_now : a.expected_status, figure_pct = now ? a.used_pct : a.expected_used_pct;
      if (rule.account_status) { const reason = `${now ? 'Used' : 'Expected at month end:'} ${figure_pct.toFixed(1)}% of the limit.`; add({ level: 'Account', item: a.item, event: 'Status', basis: now ? 'Month to date' : 'Forecast', status, status_name: STATUS[status], figure_pct, reason, message: `${place}${now ? '' : 'expected '}${STATUS[status]}. ${reason}` }); }
      else add({ level: 'Account', item: a.item, event: rule.look_at ? rule.rule_id : 'Few patients', reason: r.lines.map(x => x.says).join(' '), message: `${place}${rule.name}.` });
    } else if (byAmount(rule)) for (const x of r.found) {
      const reason = `Average SAR ${n0(x.average)} a patient, from ${many(x.patients, 'patient')}. The rule starts at ${n0(rule.average_from)}.`;
      add({ level: rule.look_at, item: x.item, event: 'Average', reason, message: `${x.item}: ${reason}` });
    } else for (const x of r.found) {
      const reason = `${pct(x.above_target_pct)} above its target today, from ${many(x.patients, 'patient')}.`;
      add({ level: rule.look_at, item: x.item, event: 'Above target', figure_pct: x.above_target_pct, reason, message: `${x.item}: ${reason}` });
    }
    return out;
  }
  /* Two rules that say the same thing give one alert */
  const sameAlert = (a, b) => ['limit_group', 'level', 'item', 'basis', 'event'].every(k => a[k] === b[k]);
  function alertsToRaise(ctx) {
    const out = [];
    for (const x of ctx.rules.filter(r => r.on).flatMap(r => alertsOf(r, ctx))) if (![...ctx.raised || [], ...out].some(a => sameAlert(a, x) && a.status >= x.status)) out.push(x);
    return out;
  }

  /* ---------- 6. the one message of a run, to the Insurance Teams chat ----------
     alerts = the new alerts. changes = what runRules returned. Only what is new. No rows = no message.
     It has amounts and doctor names. No patient IDs.
     An account is compared with its limit, a specialty or a doctor with its target. A campaign list shows the figures of the account. */
  function messageRows({ alerts, changes, factsFor }) {
    const row = (part, what, x, more) => {
      const f = factsFor(x.limit_group), level = x.list ? 'Account' : x.level, d = f.stop ? null : level === 'Account' ? f.Account[0] : (level === 'Doctor' ? f.Doctors : f.Specialties).find(y => y.item === x.item);
      const compared_amount = !d ? null : level === 'Account' ? f.limit_amount : d.target_today;
      return {
        part, what, limit_group: GROUPS[x.limit_group], where: x.level === 'Doctor' && d && d.specialty ? `${x.item}, ${d.specialty}` : x.item, figures_of: level,
        count: d ? d.patients : null, charge: d ? d.counted : null, average: d ? d.counted / d.patients : null, compared_with: level === 'Account' ? 'Limit' : 'Target', compared_amount, over_under: d ? d.above_target_amount : null,
        team: '', due_on: '', rule_id: x.rule_id, ...more
      };
    };
    const task = (part, change) => changes.filter(c => c.change === change).map(({ task: t }) => row(part, t.action_type, t, { team: t.team, due_on: t.due_on }));
    return [
      ...alerts.map(x => row('Alerts', x.status_name ? `${x.basis === 'Forecast' ? 'Expected: ' : ''}${x.status_name}, ${pct(x.figure_pct)}` : x.event === 'Above target' ? `${pct(x.figure_pct)} above target` : x.reason, x)),
      ...task('Sent to the teams', 'Send'), ...task('Waits for your approval', 'Suggest')
    ];
  }

  /* ---------- 7. the form: the first problem, or nothing. The page and the server use the same check ---------- */
  const plainName = t => (t || '').trim().replace(/\s+/g, ' ').toLowerCase();
  /* rules = all saved rules: two rules cannot have the same name */
  function problemOf(rule, { action_types: types, teams, rules = [] }) {
    const whole = v => v > 0 && v % 1 === 0 && v < 1000, seen = new Set();      /* the field holds 3 digits */
    if (!plainName(rule.name)) return 'Write a name.';
    { const x = rules.find(x => x.rule_id !== rule.rule_id && plainName(x.name) === plainName(rule.name)); if (x) return `${x.rule_id} has this name already.`; }
    if (!rule.account_status && !rule.look_at && !rule.patients_below_pct && rule.patients_below_pct !== 0) return 'Tick at least one line in WHEN.';
    if (rule.account_status && !STATUS.slice(1).includes(rule.account_status)) return 'Choose the status of the account.';
    if (rule.limit_group !== 'OPD' && (rule.look_at || rule.patients_below_pct)) return 'INP and ICU have no targets yet. Use only the account line.';
    if (rule.look_at && byAmount(rule) && !empty(rule.above_target_pct)) return 'Choose one: above its target, or an average in SAR.';
    if (rule.look_at && byAmount(rule) && !(rule.average_from >= 1 && rule.average_from <= 100000 && rule.average_from % 1 === 0)) return 'Write the average in SAR, a whole number from 1 to 100,000.';
    if (rule.look_at && !byAmount(rule) && (empty(rule.above_target_pct) || !(rule.above_target_pct >= 0 && rule.above_target_pct <= 1000))) return 'Write how far above the target, from 0 to 1,000.';
    if (!empty(rule.patients_below_pct) && !(rule.patients_below_pct >= 1 && rule.patients_below_pct <= 100)) return 'Few patients needs a percent from 1 to 100.';
    if (!rule.actions.length) return 'Add at least one action or alert.';
    for (const a of rule.actions) {
      const alert = a.kind === 'Alert', name = alert ? 'The alert' : `"${a.action_type}"`, level = levelOf(rule, a), t = alert ? null : typeOf(a.action_type, types);
      if (t && !a.action_type) return 'Choose an action.';
      if (t && !t.groups.includes(rule.limit_group)) return `${name} is not for ${GROUPS[rule.limit_group]}.`;
      if (a.for_whom === FOUND && !rule.look_at) return `${name} is for the ones found. Tick the line "Specialty or doctor", or change "For".`;
      if (rule.limit_group !== 'OPD' && level !== 'Account') return 'For INP and ICU, choose the whole account.';
      if (t && !t.about.includes(level)) return `${name} cannot be for ${{ Account: 'the whole account', Specialty: 'a specialty', Doctor: 'a doctor' }[level]}.`;
      if (a.for_whom === CHOSEN && !a.specialties.length) return `Choose the specialties for ${name}.`;
      if (t && !teams.some(x => x.team_name === a.team && x.state !== 'Off')) return `Choose a team for ${name}.`;
      if (t && !whole(a.due_days)) return '"Due in" must be a whole number of days, from 1 to 999.';
      const key = alert ? 'Alert|' + a.for_whom : [a.action_type, a.team, a.for_whom].join('|');
      if (seen.has(key)) return alert ? 'The same alert is there twice.' : `${name} for ${a.team} is there twice. Use one line.`;
      seen.add(key);
    }
    return '';
  }

  /* ---------- 8. once a day, for each task ---------- */
  const WEEKEND = [5, 6];                                                     /* Friday and Saturday */
  function workingDaysAfter(date, n) { while (n > 0) { date = addDays(date, 1); if (!WEEKEND.includes(new Date(date).getUTCDay())) n--; } return date; }

  /* Returns what is due today for one action: 'Remind Insurance', 'Remind the team', 'Escalate', 'Show again', 'Check the result', 'Expire'. */
  function followUp(a, today, settings, month_end) {
    const due = [];
    if (a.state === 'Suggested' && !a.review_reminder_on && today >= workingDaysAfter(a.created_on, settings.review_days_insurance)) due.push('Remind Insurance');
    if (isOpen(a)) {
      if (!a.reminder_on && today >= addDays(a.due_on, -settings.remind_days_before)) due.push('Remind the team');
      if (!a.escalated_on && today >= addDays(a.due_on, settings.escalate_days_after)) due.push('Escalate');
      else if (a.escalated_on && today > a.escalated_on && days(a.escalated_on, today) % settings.show_again_days === 0) due.push('Show again');
    }
    if (a.state === 'Done' && !a.result && a.measured_by !== 'None' && days(a.ended_on, today) >= settings.result_check_days) due.push('Check the result');
    if (waits(a) && today > month_end) due.push('Expire');
    return due;
  }

  /* ---------- the state moves of an action ---------- */
  const MOVES = {
    Suggested: ['Open', 'Rejected', 'Expired'],
    Open: ['Acknowledged', 'In progress', 'Done', 'Not feasible', 'Cancelled'], Acknowledged: ['In progress', 'Done', 'Not feasible', 'Cancelled'], 'In progress': ['Done', 'Not feasible', 'Cancelled'],
    Done: ['Open'], Rejected: [], Expired: [], 'Not feasible': [], Cancelled: []
  };
  const NOTE_NEEDED = ['Rejected', 'Not feasible', 'Cancelled'];
  /* Empty = allowed. Otherwise the reason why not. */
  function mayMove(a, to, note) {
    if (!MOVES[a.state].includes(to)) return `${a.state} cannot become ${to}`;
    if (a.state === 'Done' && a.result) return 'The result is already checked';
    return NOTE_NEEDED.includes(to) && !(note || '').trim() ? 'Write a note' : '';
  }

  return { STATUS, FOUND, CHOSEN, ALL, GROUPS, sayWhen, checkRule, typeOf, levelOf, approvalFixed, atOnce, patientsText, tasksOf, sameTask, blocks, isOpposite, oppositeOf, runRules, alertsOf, alertsToRaise, messageRows, problemOf, workingDaysAfter, followUp, MOVES, mayMove, isOpen, waits };
}));
