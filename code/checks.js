/* Insurance Limit Control: the input checks. What a user may save.
   Version 1, 28 Dec 2026. DRAFT, tested with invented data only.

   - Each check returns the text for the user, or '' when the input is fine. Nothing is saved here.
   - Use the same check in the page, and again on the server before saving. A page alone is not a lock.
   - The form of a scenario rule is checked by problemOf in rules.js. The moves of a task, and their notes, by mayMove in rules.js.
   - The values are in Settings. Only the range of a field, for example 1 to 28 days, is here: outside of it a value can never be right.
   - The names of the fields are the ones of reference/DATA.md. Dates are text, 2027-01-26. today = the date in Saudi Arabia. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make();
  else root.LimitChecks = make();
}(typeof self === 'undefined' ? this : self, function () {
  'use strict';

  /* ---------- small helpers ---------- */
  /* "Review  Charge " and "review charge" are the same name */
  const tidy = text => String(text ?? '').trim().replace(/\s+/g, ' ');
  const sameName = (a, b) => tidy(a).toLowerCase() === tidy(b).toLowerCase();
  const dayBefore = date => new Date(Date.parse(date) - 864e5).toISOString().slice(0, 10);
  const firstOfMonth = date => date.slice(0, 8) + '01';
  const show = v => v.toLocaleString('en-US');

  /* range = [lowest, highest, only whole numbers]. highest null = no maximum. An amount in SAR has no range: only above 0. */
  function problemOfNumber(value, name, [low, high, whole]) {
    const wrong = tidy(value) === '' || !Number.isFinite(+value);
    if (high === null && !whole) return !wrong && +value > 0 ? '' : `${name} must be above 0.`;
    if (!wrong && !(whole && +value % 1) && +value >= low && (high === null || +value <= high)) return '';
    return `${name}: write a ${whole ? 'whole ' : ''}number${high === null ? `, ${show(low)} or more` : ` from ${show(low)} to ${show(high)}`}.`;
  }
  const MONEY = [0, null, false], DAYS = [1, 31, true], PACE = [1, 28, true], TRIES = [1, 5, true], ROWS = [1, 50, true], PEOPLE = [1, null, true];

  /* ---------- 1. System settings. The key is the key of the setting ---------- */
  const SETTINGS = {
    history_months: [1, 12, true], on_hold_fall: [1, 100, false], retry_load: TRIES, late_after_hours: [1, 24, true], rule_end_warning: [1, 90, true],
    first_days: PACE, pace_days: PACE, top_number: ROWS, min_patients_row: PEOPLE, min_patients_history: PEOPLE, usually_above: [1, 1000, false],
    medication_price: MONEY, patient_reference: MONEY, patient_review_amount: MONEY, campaigns_more_below: [1, 100, false],
    review_days_insurance: DAYS, pause_days: DAYS, remind_days_before: DAYS, escalate_days_after: DAYS, show_again_days: DAYS, result_check_days: DAYS,
    preview_warning: PEOPLE, retry_message: TRIES
  };
  function problemOfSetting(key, value, name) {
    if (key === 'amount_that_counts') return ['company_share', 'net_amount'].includes(value) ? '' : 'Choose the amount that counts.';
    if (key === 'load_times') {
      const l = String(value).split(',').map(x => x.trim());
      if (!l.every(x => /^([01]\d|2[0-3]):[0-5]\d$/.test(x))) return 'Write hours like 06:00, 12:00.';
      return new Set(l).size < l.length || [...l].sort().join() !== l.join() ? 'Write each hour once, the earliest first.' : '';
    }
    if (key === 'patient_review_amount' && tidy(value) === '') return '';                /* empty = off */
    return SETTINGS[key] ? problemOfNumber(value, name, SETTINGS[key]) : 'This setting is not known.';
  }

  /* ---------- 2. Limit rules ---------- */
  const LEVELS = [['warning_from', 'Warning from', [1, 100, true]], ['over_from', 'Over limit from', [1, 200, true]], ['tolerance_from', 'Above tolerance from', [1, 300, true]], ['min_count', 'Patients or nights needed', PEOPLE], ['busy_day_above', 'Busy day above', [101, 1000, true]]];
  /* The numbers of a rule. Also for the defaults of new rules */
  function problemOfLevels(r) {
    for (const [key, name, range] of LEVELS) {
      if (key === 'tolerance_from' && tidy(r[key]) === '') continue;                     /* empty = no such status */
      const p = problemOfNumber(r[key], name, range); if (p) return p;
    }
    if (+r.over_from <= +r.warning_from) return 'Over limit must be higher than Warning.';
    return tidy(r.tolerance_from) !== '' && +r.tolerance_from <= +r.over_from ? 'Above tolerance must be higher than Over limit.' : '';
  }
  const VALUES = ['limit_amount', ...LEVELS.map(x => x[0])];
  /* 1150 and "1150.00" are the same number */
  const differ = (a, b) => VALUES.some(k => tidy(a[k]) === '' || tidy(b[k]) === '' ? tidy(a[k]) !== tidy(b[k]) : +a[k] !== +b[k]);
  /* waiting = it has not started. running = it counts today. ended = its last day has passed */
  const stateOfRule = (r, today) => r.valid_to && r.valid_to < today ? 'ended' : r.valid_from >= today ? 'waiting' : 'running';
  const overlaps = (a, b) => (!b.valid_to || a.valid_from <= b.valid_to) && (!a.valid_to || b.valid_from <= a.valid_to);

  /* A new rule, or a change of `old`. from = the first day of a change of a running rule.
     rules = all limit rules of this account and business unit. */
  function problemOfLimitRule(r, { rules, today, old = null, from = '' }) {
    if (!['OPD', 'INP', 'ICU'].includes(r.limit_group)) return 'Choose the limit group.';
    const p = problemOfNumber(r.limit_amount, 'Limit', MONEY) || problemOfLevels(r); if (p) return p;
    if (!r.valid_from) return 'Choose Valid from.';
    if (r.valid_to && r.valid_to < r.valid_from) return 'Valid to cannot be before Valid from.';
    const state = old ? stateOfRule(old, today) : '';
    if (state === 'ended') return 'This rule has ended. Its days keep their limit. Add a new rule.';
    if (state === 'running') {
      if (r.limit_group !== old.limit_group || r.valid_from !== old.valid_from) return 'This rule is running. Its group and its first day cannot change.';
      if (r.valid_to && r.valid_to < dayBefore(today)) return 'Past days keep their limit. Valid to is yesterday or later.';
      if (differ(r, old)) {
        if (!from) return 'This rule is running. From which date does the change count?';
        if (from < today) return 'Past days keep their limit. The change starts today or later.';
        if (r.valid_to && from > r.valid_to) return 'The change starts after the last day of this rule.';
      }
    } else if (r.valid_from < firstOfMonth(today)) return `This month is closed. A rule starts on ${firstOfMonth(today)} or later.`;
    const other = rules.find(x => x !== old && x.rule_id !== (old || {}).rule_id && x.limit_group === r.limit_group && overlaps(r, x));
    return other ? `${other.rule_id} already covers these dates. Set its Valid to first.` : '';
  }
  /* What to save. A changed number of a running rule: the old rule ends the day before, and a new one starts. So past days never change. */
  function limitRuleRows(r, { today, old = null, from = '' }) {
    if (!old) return { add: r };
    if (stateOfRule(old, today) !== 'running' || !differ(r, old)) return { change: r };
    return { change: { ...old, valid_to: dayBefore(from) }, add: { ...r, rule_id: '', valid_from: from } };
  }

  /* ---------- 3. Exclusion codes ----------
     row = { code, limit_group: OPD | INP, category, valid_from, valid_to }. INP also counts for ICU. */
  function problemOfExclusion(row, { codes, known, today, old = null }) {
    if (!tidy(row.code)) return 'Write a code.';
    if (!known(row.code)) return `${row.code} is not found in Dotcare.`;
    if (!row.category) return 'Choose a category.';
    if (!row.valid_from) return 'Choose Valid from.';
    if (row.valid_to && row.valid_to < row.valid_from) return 'Valid to cannot be before Valid from.';
    if (row.category === 'Chemotherapy') { if (row.valid_from !== firstOfMonth(today)) return `Chemotherapy must be valid from ${firstOfMonth(today)}, day 1 of the month.`; }
    else if (row.valid_from < today) return 'This code cannot start in the past. Closed days keep their result.';
    const d = codes.find(x => x !== old && x.code === row.code && x.limit_group === row.limit_group && x.state !== 'Rejected' && overlaps(row, x));
    return d ? `This code is already in the list: ${d.exclusion_id}, ${d.state}, from ${d.valid_from}.` : '';
  }
  /* A second person approves. Nobody approves an own code */
  const mayApprove = (row, user, known) => row.added_by !== user && known(row.code) && !!row.category;

  /* ---------- 4. Actions, teams and names ---------- */
  function problemOfAction(name, action_types) {
    if (tidy(name).length < 5) return 'Write a clear name.';
    return action_types.some(x => sameName(x.action_name, name)) ? 'This action is already there.' : '';
  }
  /* An email address, or a link to a Teams channel */
  const isAddress = a => /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;.]{2,}$/.test(tidy(a)) || /^https:\/\/[^\s/]+\.[^\s]+$/.test(tidy(a));
  function problemOfTeam({ team_name, address, manager }, teams) {
    if (tidy(team_name).length < 2 || tidy(team_name).includes(',')) return 'Write one team name, without a comma.';
    if (teams.some(x => sameName(x.team_name, team_name))) return 'This team is already there.';
    if (!tidy(address)) return 'Write the address, or the task cannot be sent.';
    if (!isAddress(address)) return 'Write an email address, or a link that starts with https://.';
    return tidy(manager) ? '' : 'Write who is told when a task is late.';
  }

  /* ---------- 5. Due date ---------- */
  const problemOfDue = (due_on, today) => !due_on ? 'Choose a due date.' : due_on < today ? 'The due date cannot be in the past.' : '';

  /* ---------- 6. Two people save the same row ----------
     opened = changed_at of the row when the form was opened. saved = the row, read again just before saving. */
  const savedByOther = (opened, saved) => saved && saved.changed_at !== opened ? `${saved.changed_by} saved this in the meantime. Cancel, and open it again.` : '';

  return { tidy, sameName, problemOfNumber, problemOfSetting, problemOfLevels, stateOfRule, problemOfLimitRule, limitRuleRows, problemOfExclusion, mayApprove, problemOfAction, isAddress, problemOfTeam, problemOfDue, savedByOther };
}));
