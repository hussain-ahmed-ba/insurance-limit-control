/* Insurance Limit Control: the six fixed rules for the first go-live.
   Version 8 DRAFT, 30 Dec 2026. Tested with invented data only.

   The logic of a rule is here and does not change on the screen. What a user may change is one row of the table Fixed rule:
     { rule_id, on, send_to, approval, number_1, number_2 }
   first() gives the first rows. check(row) runs before saving. run() gives the tasks. Nothing is saved or sent here.
   A task starts a review. It never blocks, delays or reduces care. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(require('./engine.js'));
  else root.LimitFixedRules = make(root.LimitEngine);
}(typeof self === 'undefined' ? this : self, function (E) {
  'use strict';

  /* {1} and {2} in the text are number_1 and number_2. n = [name, first value, lowest, highest].
     locked = Insurance must always approve: tasks to a doctor and about follow-up visits. */
  const RULES = [
    { rule_id: 'FR-1', name: 'Same specialty twice', groups: 'OPD', on: true, locked: true, send_to: 'Contact Center',
      when: 'The same patient has {1} or more visits to the same specialty in one month', then: 'Check if the second booking was needed', n: [['Visits', 2, 2, 20]] },
    { rule_id: 'FR-2', name: 'Above own history', groups: 'OPD and ER', on: true, locked: false, send_to: 'Department Manager',
      when: 'The average of a specialty is more than {1}% above its last full months, with at least {2} patients', then: 'Review the cases of the month', n: [['Percent', 10, 0, 200], ['Patients', 5, 1, 1000]] },
    { rule_id: 'FR-3', name: 'New patients needed', groups: 'OPD and ER', on: true, locked: false, send_to: 'CRM',
      when: 'Used % is over {1}%', then: 'Bring new patients. The app calculates how many', n: [['Percent', 100, 100, 200]] },
    { rule_id: 'FR-4', name: 'Many specialties', groups: 'OPD', on: false, locked: false, send_to: 'Family Medicine',
      when: 'The same patient visits {1} or more different specialties in one month', then: 'Coordinate the care of the patient', n: [['Specialties', 3, 2, 20]] },
    { rule_id: 'FR-5', name: 'Cost above the night limit', groups: 'INP, ICU', on: false, locked: true, send_to: 'Admitted doctor',
      when: 'The visit has at least {1} nights, and its cost per night is above the limit', then: 'Review the cost of the visit', n: [['Nights', 2, 1, 30]] },
    { rule_id: 'FR-6', name: 'Long stay', groups: 'INP, ICU', on: false, locked: false, send_to: 'Coordinators',
      when: 'FR-5 is true, the visit has {1} or more nights, and the patient is still in the hospital', then: 'Plan the discharge. Replaces the task of FR-5', n: [['Nights', 7, 2, 90]] }
  ];
  const first = () => RULES.map(r => ({ rule_id: r.rule_id, on: r.on, send_to: r.send_to, approval: true, number_1: r.n[0][1], number_2: r.n[1] ? r.n[1][1] : '' }));

  /* '' = the row can be saved. Else the text for the user. Run it on the screen and again on the server. */
  function check(row) {
    const r = RULES.find(x => x.rule_id === row.rule_id);
    if (!r) return 'This rule does not exist.';
    for (const [i, [name, , low, high]] of r.n.entries()) {
      const v = row['number_' + (i + 1)];
      if (typeof v !== 'number' || !Number.isInteger(v) || v < low || v > high) return `${r.name}: ${name} must be a whole number from ${low} to ${high}.`;
    }
    if (!String(row.send_to || '').trim()) return `${r.name}: choose who gets the task.`;
    if (!row.approval && (r.locked || /doctor|^HR$/i.test(row.send_to))) return `${r.name}: Insurance must approve this task first.`;
    return '';
  }

  /* lines = prepare().lines, this month and the full months before it, in one list.
     rows = the table Fixed rule. limits = { OPD, INP, ICU }: the limit rule of today for each group.
     campaigns_open = Map specialty → yes or no. saved = Set of the keys that already have a task: one task a month for each item. */
  function run({ lines, today, rows, limits, settings, campaigns_open = new Map(), saved = new Set() }) {
    const wrong = rows.map(check).filter(Boolean); if (wrong.length) throw new Error(wrong[0]);
    const row = id => rows.find(r => r.rule_id === id) || { on: false }, month = E.monthOf(today), out = [];
    const until = lines.filter(l => l.service_date <= today), now = until.filter(l => E.monthOf(l.service_date) === month), opd = now.filter(l => l.group === 'OPD');
    const add = (rule_id, item, more) => {
      const key = [rule_id, month, item].join('|'), r = RULES.find(x => x.rule_id === rule_id), v = row(rule_id);
      if (!saved.has(key)) out.push({ key, rule_id, item, ...more, text: r.then, send_to: v.send_to, state: v.approval ? 'Suggested' : 'Open' });
    };
    const by = (list, key) => { const m = new Map(); for (const l of list) { const k = key(l); m.has(k) ? m.get(k).push(l) : m.set(k, [l]); } return m; };
    const different = (list, field) => [...new Set(list.map(l => l[field]))];
    const months = []; for (let i = 0, m = month; i < settings.history_months; i++) months.push(m = E.monthBefore(m));
    /* The normal average of a specialty. Too few patients in the history: not known. */
    const normal = specialty => { const t = E.trend(lines, 'specialty', specialty, months), p = t.reduce((s, x) => s + x.patients, 0); return p >= settings.min_patients_history ? t.reduce((s, x) => s + x.counted, 0) / p : null; };

    /* A visit with only excluded services is no visit here: chemotherapy comes back often */
    const visits = opd.filter(l => l.department === 'OPD' && !l.credit && !l.reason);
    if (row('FR-1').on) for (const l of by(visits, x => x.patient_id + '|' + x.specialty).values()) {
      const v = different(l, 'visit_id');
      if (v.length >= row('FR-1').number_1) add('FR-1', l[0].patient_id + '|' + l[0].specialty, { patient_id: l[0].patient_id, specialty: l[0].specialty, visits: v });
    }
    if (row('FR-2').on) for (const [specialty, l] of by(opd, x => x.specialty)) {
      const t = E.totals(l, 'OPD'), n = normal(specialty);
      if (n && t.patients >= row('FR-2').number_2 && t.counted * 100 - t.patients * n * (100 + row('FR-2').number_1) > 1e-6) add('FR-2', specialty, { specialty, patients: t.patients, average: t.counted / t.patients, normal_average: n });
    }
    if (row('FR-3').on && limits.OPD) {
      const s = E.summary(E.totals(opd, 'OPD'), limits.OPD);
      if (s.count >= limits.OPD.min_count && s.counted * 100 - row('FR-3').number_1 * s.limit_total > 1e-6) {
        const choices = [...campaigns_open].filter(x => x[1]).map(([specialty]) => { const n = normal(specialty); return { specialty, normal_average: n, patients_needed: n === null ? null : E.patientsNeeded(s.loss, limits.OPD.limit_amount, n) }; })
          .filter(x => x.patients_needed !== null).sort((a, b) => a.patients_needed - b.patients_needed);
        add('FR-3', 'OPD and ER', { used_pct: s.used_pct, loss: s.loss, choices });       /* choose one specialty: the numbers are not added up */
      }
    }
    if (row('FR-4').on) for (const [patient_id, l] of by(visits, x => x.patient_id)) {
      const s = different(l, 'specialty');
      if (s.length >= row('FR-4').number_1) add('FR-4', patient_id, { patient_id, specialties: s });
    }
    /* The whole stay, also its nights of last month. Package days and rooms that wait are not in these lines */
    const bed = l => l.group === 'INP' || l.group === 'ICU', current = new Set(now.filter(bed).map(l => l.visit_id));
    if (row('FR-5').on || row('FR-6').on) for (const [visit_id, l] of by(until.filter(x => bed(x) && current.has(x.visit_id)), x => x.visit_id)) {
      const units = ['INP', 'ICU'].filter(g => limits[g]).map(unit => {
        const own = l.filter(x => x.group === unit), nights = own.reduce((s, x) => s + x.night, 0), counted = E.money(own.reduce((s, x) => s + (x.reason ? 0 : x.amount), 0));
        return { unit, nights, counted, average: nights ? counted / nights : null, limit: limits[unit].limit_amount };
      }).filter(u => u.nights >= row('FR-5').number_1 && u.counted - u.nights * u.limit > 1e-6);
      if (!units.length) continue;
      const nights = l.reduce((s, x) => s + x.night, 0), more = { visit_id, doctor: l[l.length - 1].doctor, nights, units };
      if (row('FR-6').on && nights >= row('FR-6').number_1 && !l.some(x => x.discharge_date)) add('FR-6', visit_id, more);
      else if (row('FR-5').on) add('FR-5', visit_id, more);
    }
    return out;
  }

  return { RULES, first, check, run };
}));
