/* Insurance Limit Control: all calculations.
   Version 1, 27 Dec 2026. DRAFT, tested with invented data only.

   - No screen parts, no connection, nothing is saved here. Figures go in, results come out.
   - No limit, percentage or number of days is written here. They come from the limit rule and from Settings.
   - Dates are text, "2027-01-26", in the time of Saudi Arabia. Text dates can be compared with < and >.
   - The name after "Card:" is the card in reference/MEASURES.md.

   The order of a load: applyLoad, prepare, totals and rows, forecast, monthlyResult, targets, then rules.js. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make();
  else root.LimitEngine = make();
}(typeof self === 'undefined' ? this : self, function () {
  'use strict';

  const DAY = 864e5;
  const addDays = (date, n) => new Date(Date.parse(date) + n * DAY).toISOString().slice(0, 10);
  const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / DAY);
  const monthOf = date => date.slice(0, 7);
  const dayOf = date => +date.slice(8);
  const daysInMonth = month => new Date(Date.UTC(+month.slice(0, 4), +month.slice(5, 7), 0)).getUTCDate();
  const monthBefore = month => monthOf(addDays(month + '-01', -1));
  /* Many small decimals can add up to 114,999.99999999999. Money is kept at 2 decimals, so exactly 100% stays 100%. */
  const money = v => Math.round(v * 100) / 100;
  const percent = (part, whole) => whole ? part / whole * 100 : 0;

  /* ---------- 1. A load ---------- */

  /* A load always holds whole months, and it REPLACES them. It never adds to them. So a cancelled line that disappears is gone here too.
     saved = the lines the app has. load = { months, lines, expected_lines }.
     Card: Check of a load */
  function applyLoad(saved, load, settings) {
    const old = { state: 'Failed', lines: saved };
    if (load.expected_lines !== undefined && load.lines.length !== load.expected_lines)
      return { ...old, reason: `${load.lines.length} of ${load.expected_lines} lines came` };
    if (!load.lines.length) return { ...old, state: 'On hold', reason: 'The load is empty' };
    const other = load.lines.find(l => !load.months.includes(monthOf(l.service_date)));
    if (other) return { ...old, reason: `A line of ${monthOf(other.service_date)} is in the load, but that month was not asked for` };
    const now = [...load.months].sort().pop(), size = lines => {
      const l = lines.filter(x => monthOf(x.service_date) === now && x.line_status !== 'Cancelled');
      return { patients: new Set(l.map(x => x.patient_id)).size, charge: l.reduce((t, x) => t + x[settings.amount_that_counts], 0) };
    };
    const a = size(saved), b = size(load.lines);
    for (const k of ['patients', 'charge']) {
      const fall = a[k] > 0 ? (a[k] - b[k]) / a[k] * 100 : 0;
      if (fall > settings.on_hold_fall && !load.accepted) return { ...old, state: 'On hold', reason: `The ${k} of the month fell ${Math.round(fall)}%` };
    }
    return { state: 'Complete', reason: '', lines: saved.filter(l => !load.months.includes(monthOf(l.service_date))).concat(load.lines) };
  }

  /* Is this page too old to save a task or a rule? Empty = no. The results are never saved: every page calculates them.
     page = { load_id, settings_version } of the open page. now = the newest ones, read again just before saving. */
  function pageIsOld(page, now) {
    if (page.load_id !== now.load_id) return 'New figures are ready. Refresh';
    return page.settings_version !== now.settings_version ? 'Settings changed. Refresh' : '';
  }

  /* ---------- 2. The lines ---------- */

  const UNITS = ['OPD', 'ER', 'INP', 'ICU'];
  /* Capital letters, small letters and spaces around a text are the same */
  const same = text => String(text ?? '').trim().toUpperCase();
  const yes = v => v === true || v === 'Yes';

  /* codes = the rows of Exclusion code. The list has thousands of codes, so it is put in a Map once. */
  const codeIndex = codes => new Map(codes.map(c => [same(c.insurer) + '|' + same(c.service_code), c]));

  /* Why is this line not in the limit? Empty = it counts. By insurer and code, never by words in a name.
     The column of the department decides: excluded_opd, excluded_er, excluded_inp or excluded_icu. It has no dates, so it counts for every month.
     Card: Not in limit */
  function exclusionReason(line, index, settings) {
    const c = index.get(same(line.account || line.contractor) + '|' + same(line.service_code));
    if (c && yes(c['excluded_' + line.department.toLowerCase()])) return c.category || 'No category';
    if (line.group !== 'OPD' && line.category === 'Medication' && line.unit_price > settings.medication_price)
      return `Medication above SAR ${settings.medication_price.toLocaleString('en-US')} a unit`;
    return '';
  }

  /* Which limit does a line belong to? OPD and ER share one. Packages and one-day cases of inpatients have none. */
  function groupOf(line, visit = { pack: false, paid_night: true }, date = line.service_date) {
    if (line.department === 'OPD' || line.department === 'ER') return 'OPD';
    if (line.package_code || visit.pack && !extraDay(visit, date)) return 'PKG';
    return visit.paid_night ? line.department : 'DAY';
  }

  /* accounts = Map contractor → account (screen "Map source values"). Bupa and Bupa Aramco are one account, so a patient with both counts once.
     Makes the lines ready. Each line gets: account, group, amount (what counts), reason (why it is not in the limit) and night (1 or 0).
     Every line that Dotcare sends is done and billed. Not counted: cancelled lines, and lines with an unknown contractor, department or specialty.
     Give all months together: a room line of 30 December with 4 nights also has nights in January.
     credit = a line with a minus. It lowers the charge, but it is no visit: no patient, no day visited, no service, no night.
     Cards: Eligible charge, Nights */
  const isRoom = line => line.room || !!line.room_class;
  function visitsOf(list, settings) {
    const m = new Map();
    for (const l of list) {
      if (l.line_status === 'Cancelled') continue;
      const v = m.get(l.visit_id) || { pack: false, paid_night: false, days: new Map() }, amount = l[settings.amount_that_counts];
      if (l.package_code) v.pack = true;
      if (isRoom(l) && !(l.quantity < 0) && amount > 0) {
        v.paid_night = true;
        for (let i = 0; i < Math.max(1, Math.round(l.quantity) || 1); i++) v.days.set(addDays(l.service_date, i), true);
      } else if ((l.package_code || isRoom(l) && amount === 0) && !v.days.has(l.service_date)) v.days.set(l.service_date, false);
      m.set(l.visit_id, v);
    }
    return m;
  }
  /* Package visit: true = a day outside the package. A date without a room line and a package line follows the last known date before it */
  function extraDay(visit, date) {
    let last = '';
    for (const d of visit.days.keys()) if (d <= date && d > last) last = d;
    return !!last && visit.days.get(last);
  }
  function prepare(lines, { codes = [], settings, accounts = null }) {
    const index = codeIndex(codes), out = { lines: [], waiting: [] }, slept = new Map();
    let list = lines;
    if (lines.some(l => l.line_id)) {               /* the same line ID twice: the last one wins */
      const m = new Map(); lines.forEach((l, i) => m.set(l.line_id || '#' + i, l)); list = [...m.values()];
    }
    const visits = visitsOf(list, settings);
    for (const line of list) {
      if (line.line_status === 'Cancelled') continue;
      /* A room line of 3 nights becomes 3 lines of one night, each on its own date and in its own month. */
      const n = isRoom(line) && line.quantity > 1 ? Math.round(line.quantity) : 1;
      for (let i = 0; i < n; i++) {
        const l = { ...line, doctor: line.doctor || 'Unknown doctor', account: accounts ? accounts.get(line.contractor) : line.contractor, amount: line[settings.amount_that_counts] / n, group: groupOf(line, visits.get(line.visit_id), addDays(line.service_date, i)), night: 0, reason: '', credit: line.quantity < 0 || line[settings.amount_that_counts] < 0 };
        if (n > 1) { l.quantity = 1; l.service_date = addDays(line.service_date, i); }
        if (!UNITS.includes(l.department) || !l.specialty || accounts && !l.account) { out.waiting.push(l); continue; }
        l.reason = exclusionReason(l, index, settings);
        if (isRoom(l) && l.amount > 0 && !l.credit && (l.group === 'INP' || l.group === 'ICU')) {
          const k = l.patient_id + '|' + l.service_date, o = slept.get(k);
          if (!o || (l.service_time || '') >= (o.service_time || '')) slept.set(k, l);      /* by time, not by the order in the load */
        }
        out.lines.push(l);
      }
    }
    /* One patient, one date, one night. ICU and ward on the same date: the last room line of the day. */
    for (const l of slept.values()) l.night = 1;
    return out;
  }

  /* ---------- 3. Totals ---------- */

  const nightsByPatient = lines => { const m = new Map(); for (const l of lines) if (l.night) m.set(l.patient_id, (m.get(l.patient_id) || 0) + 1); return m; };
  /* OPD and ER: patients. INP and ICU: the nights of these patients. */
  const countOf = (patients, group, nights) => group === 'OPD' ? patients.size : [...patients].reduce((t, p) => t + (nights.get(p) || 0), 0);

  /* Patients are counted once, also when all their charges are not in the limit. They are never added up from other rows.
     nights = nightsByPatient of the whole group, needed when "lines" is only a part of it.
     Cards: Eligible charge, Not in limit, Counted charge, Unique patients, Nights */
  function totals(lines, group, nights = nightsByPatient(lines)) {
    const patients = new Set(); let counted = 0, excluded = 0;
    for (const l of lines) { if (!l.credit) patients.add(l.patient_id); if (l.reason) excluded += l.amount; else counted += l.amount; }
    counted = money(counted); excluded = money(excluded);
    return { patients: patients.size, count: countOf(patients, group, nights), counted, excluded, eligible: money(counted + excluded) };
  }

  /* The exact figure decides the status. Rounding is only for the screen: 99.996% shows as 100.00%, and stays Warning.
     Card: Status */
  function status(s, rule) {
    const from = p => p && s.counted * 100 - p * s.limit_total >= -1e-6;
    if (s.count < rule.min_count || !s.count) return 'Not enough data';
    return from(rule.tolerance_from) ? 'Above tolerance' : from(rule.over_from) ? 'Over limit' : from(rule.warning_from) ? 'Warning' : 'Within limit';
  }

  /* Cards: Average, Limit total, Used %, Room left, Loss, Status */
  function summary(t, rule) {
    const limit_total = t.count * rule.limit_amount, s = {
      ...t, limit_amount: rule.limit_amount, limit_total,
      average: t.count ? t.counted / t.count : null, used_pct: limit_total ? percent(t.counted, limit_total) : null,
      room_left: money(limit_total - t.counted), loss: Math.max(0, money(t.counted - limit_total))
    };
    s.status = status(s, rule);
    return s;
  }

  /* The limit rule of one date. A limit that changes in the month: each day has the rule of that day,
     and the month result has the rule of its last day. */
  const limitRule = (rules, group, date) => rules.find(r => r.limit_group === group && r.valid_from <= date && (!r.valid_to || date <= r.valid_to));

  /* One row for each specialty, doctor, service, diagnosis or department.
     INP and ICU: only charge and share. A night belongs to the whole stay. If each specialty of a stay gets all its nights, the rows add up
     to more nights than there are, and each average is too low. Only the list by patient has an average a night.
     Cards: Charge by specialty, Share, Against the Bupa limit, Services a patient, Visits a patient */
  function rows(lines, key, group, rule, nights = nightsByPatient(lines)) {
    const m = new Map();
    for (const l of lines) {
      const k = typeof key === 'function' ? key(l) : l[key] || (key === 'main_diagnosis' ? 'No diagnosis' : 'Unknown');
      let x = m.get(k); if (!x) m.set(k, x = { list: [], visits: new Set(), services: 0, quantity: 0 });
      x.list.push(l); x.quantity += l.quantity; if (!l.credit) { x.services++; x.visits.add(l.visit_id); }
    }
    const all = totals(lines, group, nights).counted, own = group === 'OPD' || key === 'patient_id';
    return [...m].map(([item, x]) => {
      const t = totals(x.list, group, nights);
      return {
        item, ...t, count: own ? t.count : null, services: x.services, visits: x.visits.size, quantity: x.quantity,
        average: own && t.count ? t.counted / t.count : null, share_pct: percent(t.counted, all),
        services_a_patient: own && t.count ? x.services / t.count : null, visits_a_patient: own && t.count ? x.visits.size / t.count : null,
        against_limit: own ? money(t.counted - t.count * rule.limit_amount) : null
      };
    }).sort((a, b) => b.counted - a.counted);
  }

  /* The specialties with the largest amount above their target. list = targetOf() of each specialty.
     OPD and ER only: INP and ICU have no targets yet. Card: What drives the gap */
  const drivers = (list, settings) => list.map(x => ({ ...x, count: x.count ?? x.patients, above: x.plus_minus ?? x.against_limit }))
    .filter(x => x.patients >= settings.min_patients_row && x.above > 0).sort((a, b) => b.above - a.above).slice(0, settings.top_number);

  /* Counted lines by category, lines that are not in the limit by reason. Card: Charge by type */
  function byType(lines) {
    const m = new Map();
    for (const l of lines) {
      const k = (l.reason ? '-' : '+') + (l.reason || l.category); let x = m.get(k);
      if (!x) m.set(k, x = { item: l.reason || l.category, excluded: !!l.reason, amount: 0 });
      x.amount += l.amount;
    }
    return [...m.values()].map(x => ({ ...x, amount: money(x.amount) })).sort((a, b) => a.excluded - b.excluded || b.amount - a.amount);
  }

  /* Card: Packages and one-day cases */
  function outsideRate(lines) {
    const one = g => { const l = lines.filter(x => x.group === g); return { cases: new Set(l.filter(x => !x.credit).map(x => x.visit_id)).size, amount: money(l.reduce((t, x) => t + x.amount, 0)) }; };
    return { packages: one('PKG'), one_day_cases: one('DAY') };
  }

  /* One row for each date. A busy day = its patients (or nights) are above {120%} of a normal day.
     A normal day = the average of the {7} days before it. Without {7} days before it there is no mark.
     Cards: Day by day, Busy day */
  function dayByDay(lines, group, rule, lastDay, settings) {
    const byDay = new Map(), seen = new Set(), out = []; let counted = 0, nights = 0;
    for (const l of lines) { byDay.has(l.service_date) ? byDay.get(l.service_date).push(l) : byDay.set(l.service_date, [l]); }
    for (let date = monthOf(lastDay) + '-01'; date <= lastDay; date = addDays(date, 1)) {
      const l = byDay.get(date) || [], t = totals(l, group), before = out.slice(-settings.pace_days);
      for (const x of l) { if (!x.credit) seen.add(x.patient_id); nights += x.night; }
      counted += t.counted;
      const n = group === 'OPD' ? seen.size : nights, normal = before.length === settings.pace_days ? before.reduce((s, x) => s + x.count, 0) / before.length : 0;
      const pct = normal ? t.count / normal * 100 : null;
      out.push({ date, charge: t.counted, count: t.count, average_to_date: n ? counted / n : null, pct_of_normal: pct, busy: pct !== null && pct > rule.busy_day_above });
    }
    return out;
  }

  /* ---------- 4. Month end ---------- */

  /* now, before = totals of today and of some days ago. Card: New patients a day, Charge a day */
  const pace = (now, before, days) => ({ new_a_day: (now.count - before.count) / days, charge_a_day: (now.counted - before.counted) / days });

  /* The month end, if one pace goes on.
     Cards: Expected patients, Expected charge, Allowed a day, Highest average per new patient, Smallest loss */
  function project(now, p, daysLeft, rule) {
    const added = Math.round(p.new_a_day * daysLeft), count = now.count + added;
    const s = summary({ count, counted: money(now.counted + p.charge_a_day * daysLeft), excluded: 0 }, rule);
    const rest = money(rule.limit_amount * count - now.counted);       /* what may still be charged until month end */
    return {
      ...s, ...p, added, days_left: daysLeft, rest,
      allowed_a_day: daysLeft ? rest / daysLeft : null,
      highest_average: daysLeft && added > 0 && rest > 0 ? rest / added : null,
      smallest_loss: Math.max(0, -rest)
    };
  }

  /* Two paces: the last {7} full days, and all full days since day 1. The worse one decides "at risk" and the expected status.
     In the first {7} days there is only one pace: last month's.
     day = the last FULL day. earlier = totals until {7} full days before it. last_month = { new_a_day, charge_a_day } of last month.
     Card: Expected used %, At risk */
  function forecast({ now, earlier, day, days_left, last_month, rule, settings }) {
    if (day <= settings.first_days && last_month) {
      const since = project(now, last_month, days_left, rule);
      return { recent: null, since, worse: since, uses_last_month: true };
    }
    const zero = { count: 0, counted: 0 }, n = settings.pace_days, since = project(now, pace(now, zero, day), days_left, rule);
    const recent = day >= n ? project(now, pace(now, day === n ? zero : earlier, n), days_left, rule) : null;
    return { recent, since, worse: recent && recent.used_pct > since.used_pct ? recent : since, uses_last_month: false };
  }

  /* Used now or expected is at Warning or worse. Card: At risk */
  const atRisk = (now, fc, rule) => now.count >= rule.min_count && [now, fc.worse].some(s => s.counted * 100 - rule.warning_from * s.limit_total >= -1e-6);

  /* allowed = "Allowed a day" that was calculated the day before. Card: Met or missed */
  const metOrMissed = (chargeOfDay, allowed) => chargeOfDay <= Math.max(0, allowed) + 1e-6 ? 'Met' : 'Missed';

  /* Example: loss 130,000, limit 1,150, a new patient costs 950: 650 new patients. Card: New patients needed */
  const patientsNeeded = (loss, limit, chargeOfOne) => loss <= 0 ? 0 : chargeOfOne < limit ? Math.ceil(money(loss / (limit - chargeOfOne))) : null;

  /* ---------- 5. Normal average and targets (OPD and ER) ---------- */

  const PATH = ' › ', LEVELS = ['Department', 'Specialty', 'Doctor'];
  const pathOf = (l, level) => [l.department, l.specialty, l.doctor].slice(0, level + 1).join(PATH);

  /* One month: patients and counted charge of the total, each department, specialty and doctor.
     An exclusion code counts in every month. Card: Normal average */
  function monthlyResult(lines, month) {
    const m = new Map(), add = (level, path, l) => {
      let x = m.get(path); if (!x) m.set(path, x = { month, level, path, who: new Set(), counted: 0, excluded: 0 });
      if (!l.credit) x.who.add(l.patient_id); if (l.reason) x.excluded += l.amount; else x.counted += l.amount;
    };
    for (const l of lines) if (l.group === 'OPD' && monthOf(l.service_date) === month) {
      add('Total', 'Total', l); LEVELS.forEach((level, i) => add(level, pathOf(l, i), l));
    }
    return [...m.values()].map(({ who, ...x }) => ({ ...x, patients: who.size, counted: money(x.counted), excluded: money(x.excluded) }));
  }

  /* All full months together, for each path. Patients are counted for each month. */
  function history(monthly) {
    const m = new Map();
    for (const r of monthly) { let x = m.get(r.path); if (!x) m.set(r.path, x = { patients: 0, counted: 0 }); x.patients += r.patients; x.counted += r.counted; }
    return m;
  }

  /* The average of one department, specialty or doctor in each month. OPD and ER.
     key = 'department', 'specialty' or 'doctor'. months = ['2026-10', …]. A patient counts once in each month.
     Lines of the full months, as for the normal average. Card: Monthly trend */
  function trend(lines, key, item, months) {
    const own = lines.filter(l => l.group === 'OPD' && l[key] === item);
    return months.map(month => {
      const { patients, counted } = totals(own.filter(l => monthOf(l.service_date) === month), 'OPD');
      return { month, patients, counted, average: patients ? counted / patients : null };
    });
  }

  /* Splits an amount by normal charge. The charge of this month is never used here.
     items = [{ patients, normal_average }]. Cards: Normal charge, Weight, Target today */
  function split(amount, items) {
    const all = items.reduce((t, x) => t + x.patients * x.normal_average, 0);
    return items.map(x => {
      const normal_charge = x.patients * x.normal_average, weight = all ? normal_charge / all : 0;
      return { ...x, normal_charge, weight, amount: amount * weight, target_today: all && x.patients ? amount * weight / x.patients : null };
    });
  }

  /* Limit total → OPD and ER → specialty → doctor. Each level adds up to the level above.
     lines = OPD and ER lines of this month until today. past = history().
     Cards: Normal average, Normal charge, Weight, Target today, Plus or minus, Against its own normal */
  function targets(lines, past, rule, settings) {
    const nodes = new Map(), all = new Set();
    for (const l of lines) {
      if (!l.credit) all.add(l.patient_id);
      LEVELS.forEach((level, i) => {
        const path = pathOf(l, i); let x = nodes.get(path);
        if (!x) nodes.set(path, x = { level, path, item: [l.department, l.specialty, l.doctor][i], parent: i ? pathOf(l, i - 1) : '', department: l.department, specialty: i ? l.specialty : '', who: new Set(), counted: 0 });
        if (!l.credit) x.who.add(l.patient_id); if (!l.reason) x.counted += l.amount;
      });
    }
    const limit_total = all.size * rule.limit_amount, out = [], total = past.get('Total');
    /* Own history, or the normal average of the level above when there are fewer than {10} patients in the history. */
    const normal = (x, up) => {
      const h = past.get(x.path);
      return h && h.patients >= settings.min_patients_history ? { normal_average: h.counted / h.patients, source: 'Own history' } : { normal_average: up.normal_average, source: up.normal_average ? 'From ' + up.item : 'No history' };
    };
    const step = (amount, parent, up) => {
      const items = [...nodes.values()].filter(x => x.parent === parent).map(x => ({ ...x, counted: money(x.counted), patients: x.who.size, ...normal(x, up) }));
      for (const x of split(amount, items)) {
        x.average = x.patients ? x.counted / x.patients : null;
        x.plus_minus = x.target_today === null ? null : x.counted - x.amount;
        x.vs_normal_pct = x.patients && x.normal_average && x.source === 'Own history' ? (x.average / x.normal_average - 1) * 100 : null;
        x.usually_above = x.level === 'Doctor' && x.source === 'Own history' && x.normal_average > up.normal_average * (1 + settings.usually_above / 100);
        out.push(x);
        if (x.level !== 'Doctor') step(x.amount, x.path, x);
      }
    };
    step(limit_total, '', { item: 'OPD and ER', normal_average: total && total.patients ? total.counted / total.patients : 0 });
    return { patients: all.size, limit_total, rows: out };
  }

  /* The target of one name. A specialty in OPD and in ER, or a doctor in two specialties, has one row in each.
     Together: the amounts are added, the patients are counted again. */
  function targetOf(t, level, item) {
    const l = t.rows.filter(x => x.level === level && x.item === item);
    if (l.length < 2) return l[0] || null;
    const who = new Set(l.flatMap(x => [...x.who])), sum = k => l.reduce((s, x) => s + x[k], 0), patients = who.size, normal_average = patients ? sum('normal_charge') / patients : 0, average = patients ? sum('counted') / patients : null;
    return { ...l[0], path: item, who, patients, counted: sum('counted'), amount: sum('amount'), normal_charge: sum('normal_charge'), normal_average, average, target_today: l[0].target_today === null ? null : sum('amount') / patients, plus_minus: l[0].target_today === null ? null : sum('counted') - sum('amount'), vs_normal_pct: normal_average && l.some(x => x.source === 'Own history') ? (average / normal_average - 1) * 100 : null, source: 'More than one row', usually_above: l.some(x => x.usually_above) };
  }

  /* A row with fewer than {10} patients has a target, but no status. Card: Target today */
  const targetStatus = (x, settings) => x.patients < settings.min_patients_row ? 'Few patients' : x.target_today === null ? 'No history' : x.plus_minus > 1e-6 ? 'Above target' : 'Within target';

  /* ---------- 6. Figures for the rules ---------- */

  /* Card: Patients against normal. same_day = patients until the same day last month. No data = the figure is not known. */
  const patientsAgainstNormal = (now, same_day) => same_day ? now / same_day * 100 : null;

  /* Unique patients of last month, until the same day. A shorter month: its last day. */
  const sameDayLastMonth = (lines, date) => {
    const m = monthBefore(monthOf(date)), last = m + '-' + String(Math.min(dayOf(date), daysInMonth(m))).padStart(2, '0');
    return new Set(lines.filter(l => l.group === 'OPD' && !l.credit && monthOf(l.service_date) === m && l.service_date <= last).map(l => l.patient_id)).size;
  };

  /* Card: Days visited, Came more than once */
  function daysVisited(lines) { const m = new Map(); for (const l of lines) if (!l.credit) { if (!m.has(l.patient_id)) m.set(l.patient_id, new Set()); m.get(l.patient_id).add(l.service_date); } return new Map([...m].map(([p, d]) => [p, d.size])); }
  const cameMoreThanOnce = lines => [...daysVisited(lines).values()].filter(n => n > 1).length;

  /* Card: Medication share. In percent of the counted charge. The rise is in points: 19% after 14% = 5 points. */
  const medicationShare = lines => { let med = 0, all = 0; for (const l of lines) if (!l.reason) { all += l.amount; if (l.category === 'Medication') med += l.amount; } return percent(med, all); };

  /* What does a patient cost who comes for the first time this month on this day or later? From the last 3 full months:
     patients whose first visit of a month, in this specialty, was on this day of the month or later.
     Fewer than {10} of them: the normal average of the specialty. Card: Usual charge of an invited patient */
  function usualCharge(pastLines, day, past, settings) {
    const m = new Map();
    for (const l of pastLines) if (l.group === 'OPD') {
      const k = [monthOf(l.service_date), l.patient_id, l.specialty].join('|'); let x = m.get(k);
      if (!x) m.set(k, x = { specialty: l.specialty, first: 99, amount: 0 });
      if (!l.credit) x.first = Math.min(x.first, dayOf(l.service_date)); if (!l.reason) x.amount += l.amount;
    }
    const out = new Map();
    for (const x of m.values()) if (x.first >= day && x.first < 99) { let y = out.get(x.specialty); if (!y) out.set(x.specialty, y = { patients: 0, amount: 0 }); y.patients++; y.amount += x.amount; }
    return specialty => {
      const y = out.get(specialty); if (y && y.patients >= settings.min_patients_history) return { charge: y.amount / y.patients, patients: y.patients, source: 'First visit on this day or later' };
      let p = 0, c = 0; for (const [path, h] of past) { const s = path.split(PATH); if (s.length === 2 && s[1] === specialty) { p += h.patients; c += h.counted; } }
      return p >= settings.min_patients_history ? { charge: c / p, patients: p, source: 'Normal average' } : { charge: null, patients: p, source: 'No history' };
    };
  }

  /* Card: Campaigns. Below {80%} of the limit: More. From 80% to 100%: no change. Above 100%: Fewer. Closed to campaigns: no change. */
  function campaignAdvice({ usual, limit, open, patients }, settings) {
    if (!open || usual === null || patients < settings.min_patients_row) return '';
    return usual * 100 < settings.campaigns_more_below * limit ? 'More' : usual > limit ? 'Fewer' : '';
  }

  /* months = the months with a review of this doctor, "2027-01". Counted back from this month. Card: Months in a row */
  function monthsInARow(months, month) {
    const has = new Set(months); let m = has.has(month) ? month : monthBefore(month), n = 0;
    while (has.has(m)) { n++; m = monthBefore(m); }
    return n;
  }

  /* ---------- 7. Did the action help? ---------- */

  /* The expected average at month end, of the account, a specialty or a doctor. The worse of the two paces.
     After the month it is the final average. Card: Expected average before and after */
  function expectedAverage({ now, earlier, day, days_left, last_month, settings }) {
    const at = p => { const n = now.count + Math.round(p.new_a_day * days_left); return n ? (now.counted + p.charge_a_day * days_left) / n : 0; };
    const zero = { count: 0, counted: 0 };
    if (!days_left) return now.count ? now.counted / now.count : 0;
    if (last_month && day <= settings.first_days) return at(last_month);
    const n = settings.pace_days;
    return Math.max(day >= n ? at(pace(now, day === n ? zero : earlier, n)) : 0, at(pace(now, zero, day)));
  }
  const resultOf = (before, after) => after < before ? 'Improved' : 'No improvement';

  /* ---------- 8. Alerts ---------- */

  const RANK = { 'Not enough data': 0, 'Within limit': 0, 'Warning': 1, 'Over limit': 2, 'Above tolerance': 3 };
  /* The subscriptions of the app of today. With the changes, a rule raises the alerts: alertsToRaise in rules.js.
     An alert comes when a status is worse than every alert of the same kind that was sent this month. So each level comes once a month.
     sent = { now, expected }: the highest rank that was sent this month. Card: Alert */
  function newAlerts(subscription, { now, expected }, sent) {
    const from = RANK[subscription.send_when], out = [];
    if (RANK[now] >= from && RANK[now] > sent.now) out.push({ basis: 'Month to date', level: now, rank: RANK[now] });
    if (expected && RANK[expected] >= from && RANK[expected] > sent.expected) out.push({ basis: 'Forecast', level: expected, rank: RANK[expected] });
    return out;
  }

  /* ---------- 9. Everything the rules can check, for one limit group and one load ----------
     month_lines = prepared lines of this month until today, with the part of today that is loaded. full_day = the last full day.
     past_lines = prepared lines of the last {3} full months. past = history() of them.
     last_month = { new_a_day, charge_a_day, same_day_patients, medication_share }.
     campaigns_open = Map specialty → yes or no. review_months = Map doctor → months.
     stop = the reason why no rule may run. A figure that is not known is null, and a check on it is never true. */
  function facts({ group, full_day, month_lines, past_lines, past, rule, settings, last_month = {}, campaigns_open = new Map(), review_months = new Map(), account = 'Bupa, AHJ', stop = '' }) {
    if (stop) return { stop };
    if (!rule) return { stop: 'No limit rule is active.' };
    const lines = month_lines.filter(l => l.group === group), nights = nightsByPatient(lines), used = summary(totals(lines, group, nights), rule);
    if (used.count < rule.min_count || !used.count) return { stop: `Not enough data: ${used.count} of ${rule.min_count} patients or nights.` };
    const until = d => totals(lines.filter(l => l.service_date <= d), group), day = dayOf(full_day), days_left = daysInMonth(monthOf(full_day)) - day, full = until(full_day);
    const fc = forecast({ now: full, earlier: until(addDays(full_day, -settings.pace_days)), day, days_left, last_month: last_month.new_a_day === undefined ? null : last_month, rule, settings });
    const out = {
      stop: '', group, used, expected: fc.worse, forecast: fc, limit_amount: rule.limit_amount, at_risk: atRisk(used, fc, rule),
      Account: [], Departments: [], Specialties: [], Doctors: [], Services: []
    };
    if (group === 'OPD') {
      const t = targets(lines, past, rule, settings), by = key => rows(lines, key, group, rule), of = (list, item) => list.find(x => x.item === item);
      const one = (level, x) => {
        const g = targetOf(t, level, x.item), target = g.target_today;
        return {
          ...x, target_today: target, vs_normal_pct: g.vs_normal_pct, average_pct_of_limit: x.average === null ? null : x.average / rule.limit_amount * 100,
          above_target_pct: target ? (x.average / target - 1) * 100 : null, above_target_amount: target === null ? null : x.counted - g.amount
        };
      };
      out.Departments = by('department').map(x => one('Department', x));
      const usual = usualCharge(past_lines, Math.min(day + 1, 31), past, settings);
      out.Specialties = by('specialty').map(x => {
        const u = usual(x.item), open = !!campaigns_open.get(x.item);
        return {
          ...one('Specialty', x), open_to_campaigns: open ? 1 : 0, usual_charge: u.charge, usual_charge_source: u.source, usual_charge_pct: u.charge === null ? null : u.charge / rule.limit_amount * 100,
          room_new_patient: u.charge === null ? null : rule.limit_amount - u.charge, campaigns: campaignAdvice({ usual: u.charge, limit: rule.limit_amount, open, patients: x.patients }, settings)
        };
      });
      out.Doctors = by('doctor').map(x => {
        /* A doctor in two specialties is compared with the one that has most of the patients. */
        const own = t.rows.filter(r => r.level === 'Doctor' && r.item === x.item).sort((a, b) => b.patients - a.patients)[0].specialty, s = of(out.Specialties, own);
        return {
          ...one('Doctor', x), specialty: own, specialty_above_target_pct: s.above_target_pct, services_above_specialty_pct: x.patients && s.services_a_patient ? (x.services_a_patient / s.services_a_patient - 1) * 100 : null,
          months_in_a_row: monthsInARow(review_months.get(x.item) || [], monthOf(full_day))
        };
      });
      out.Services = out.Specialties.flatMap(s => rows(lines.filter(l => l.specialty === s.item), l => l.service_code, group, rule).map(x => {
        const name = lines.find(l => l.service_code === x.item).service_name;
        return {
          ...x, item: s.item + PATH + name, service_code: x.item, service_name: name, specialty: s.item, share_of_specialty_pct: percent(x.counted, s.counted),
          specialty_target_pct: s.target_today ? s.average / s.target_today * 100 : null, above_target_amount: x.counted
        };
      }));
    }
    const share = last_month.medication_share;
    out.Account = [{
      item: account, patients: used.count, counted: used.counted, used_pct: used.used_pct, expected_used_pct: fc.worse.used_pct, loss: used.loss, days_left, above_target_amount: -used.room_left,
      status_now: RANK[used.status], expected_status: RANK[fc.worse.status],
      patients_vs_normal_pct: patientsAgainstNormal(full.count, last_month.same_day_patients), came_more_than_once: cameMoreThanOnce(lines),
      specialties_more_campaigns: out.Specialties.filter(x => x.campaigns === 'More').length, medication_share_rise: share === undefined ? null : medicationShare(lines) - share
    }];
    return out;
  }

  return {
    addDays, daysBetween, monthOf, dayOf, daysInMonth, monthBefore, money, percent, applyLoad, pageIsOld, codeIndex, exclusionReason, groupOf, prepare,
    nightsByPatient, totals, status, summary, limitRule, rows, drivers, byType, outsideRate, dayByDay, pace, project, forecast, atRisk, metOrMissed, patientsNeeded,
    monthlyResult, history, trend, split, targets, targetOf, targetStatus, patientsAgainstNormal, sameDayLastMonth, daysVisited, cameMoreThanOnce, medicationShare,
    usualCharge, campaignAdvice, monthsInARow, expectedAverage, resultOf, RANK, newAlerts, facts, PATH
  };
}));
