/* Insurance Limit Control: the first rows of the setting tables.
   Version 3, 28 Dec 2026. DRAFT. An Admin can change every value here on the screen. No value is typed in engine.js or rules.js.
   Not here: exclusion codes. The real list comes from the owners. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make();
  else root.LimitFirstRows = make();
}(typeof self === 'undefined' ? this : self, function () {
  'use strict';

  /* Table System setting: key, name on the screen, unit, first value */
  const settings = [
    ['amount_that_counts', 'Amount that counts', 'company_share or net_amount', 'company_share'],
    ['room_service', 'Service name of a room night', 'text', 'Accommodation'],
    ['package_category', 'Product Classification of a package', 'text', 'Packages'],
    ['load_times', 'Load times', 'hours, Saudi Arabia', '06:00, 12:00, 18:00'],
    ['history_months', 'Full months for the weights', 'months', 3],
    ['on_hold_fall', 'Load on hold when the month falls more than', '%', 20],
    ['retry_load', 'Try a failed load again', 'times', 1],
    ['late_after_hours', 'Data is late after', 'hours', 2],
    ['rule_end_warning', 'Warn before a limit rule ends', 'days', 14],
    ['first_days', "Days on last month's pace", 'days', 7],
    ['pace_days', 'Days of the recent pace, and of a normal day', 'days', 7],
    ['top_number', 'Top number', 'rows', 5],
    ['min_patients_row', 'Minimum patients for a row', 'patients', 10],
    ['min_patients_history', 'Patients needed in the history', 'patients', 10],
    ['usually_above', 'Usually above the specialty', '%', 20],
    ['medication_price', 'INP and ICU medication: not in the limit above a unit price of', 'SAR', 500],
    ['patient_reference', 'Patients: reference for one patient', 'SAR', 1000],
    ['patient_review_amount', 'Patient review amount. Empty = off', 'SAR', ''],
    ['campaigns_more_below', 'More campaigns: usual charge of an invited patient below', '% of the Bupa limit', 80],
    ['review_days_insurance', 'Remind Insurance to review a suggestion after', 'working days', 1],
    ['pause_days', 'A rejected action returns after', 'days', 7],
    ['remind_days_before', 'Remind the team before the due date', 'days', 1],
    ['escalate_days_after', 'Tell the manager after the due date', 'days', 2],
    ['show_again_days', 'Show an overdue action again every', 'days', 7],
    ['result_check_days', 'Check the result after Done', 'days', 7],
    ['preview_warning', 'CHECK warns above', 'tasks', 20],
    ['retry_message', 'Try a failed message again', 'times', 1]
  ];

  /* Table Limit rule */
  const limit = (limit_group, limit_amount) => ({ limit_group, limit_amount, warning_from: 90, over_from: 100, tolerance_from: 120, min_count: 50, busy_day_above: 120, valid_from: '2027-01-01', valid_to: '' });
  const limit_rules = [limit('OPD', 1150), limit('INP', 5000), limit('ICU', 6200)];

  /* Table Action type. always approval = an Admin cannot change it. campaign = only specialties that are open to campaigns.
     about = what a task can be about. groups = the limit groups where it fits. text = what the team reads, without amounts. */
  const SP = ['Specialty'], EACH = ['Account', 'Specialty', 'Doctor'], EVERY = ['OPD', 'INP', 'ICU'];
  const action_types = [
    ['Increase campaign volume', 'Increase', 'Account', false, true, SP, ['OPD'], 'Bring new patients to these specialties:'],
    ['Decrease campaign volume', 'Decrease', 'Account', false, true, SP, ['OPD'], 'Fewer campaigns for these specialties:'],
    ['Invite patients who did not come this month', 'Increase', 'Account', false, false, SP, ['OPD'], 'Fewer patients came than last month. Open the patient list here. Invite for these specialties:'],
    ['Open more appointment slots for new patients', 'Increase', 'Account', false, false, SP, ['OPD'], 'New patients need free slots in:'],
    ['Offer another date for non-urgent follow-ups', 'None', 'Account', true, false, ['Account', 'Specialty'], ['OPD'], 'Only non-urgent visits, and only when the physician agrees. Open the patient list here.'],
    ['Review specialty charge', 'Decrease', 'Item', false, false, SP, ['OPD'], 'This specialty is above its target.'],
    ['Review of requested services', 'Decrease', 'Item', true, false, ['Doctor'], ['OPD'], 'This doctor is above the target. This is a review, not a cap.'],
    ['Service mix review', 'Decrease', 'Item', false, false, EACH, EVERY, ''],
    ['Pharmacy review of high-cost items', 'None', 'Account', false, false, ['Account', 'Specialty'], EVERY, ''],
    ['Check exclusions first, then length of stay', 'None', 'Account', false, false, ['Account'], ['INP', 'ICU'], ''],
    ['Other', 'None', 'Item', false, false, EACH, EVERY, '']
  ].map(([action_name, direction, measured_by, approval_fixed, campaign, about, groups, team_text]) => ({ action_name, direction, measured_by, approval_fixed, campaign, about, groups, team_text, state: 'Active' }));

  /* Table Team. The address (email or Teams) is empty: each team gives its own. Without it nothing can be sent. manager = who is told when a task is late. */
  const teams = [['Networking', 'Networking manager'], ['CRM', 'CRM manager'], ['Contact Center', 'Contact Center manager'], ['OPD Coordinators', 'Medical director'], ['Medical Audit and Insurance', 'Medical director'], ['Clinical Governance', 'Medical director'], ['HR', 'HR manager', true], ['Pharmacy', 'Pharmacy head'], ['Insurance', 'Insurance manager'], ['Insurance and Bed Management', 'Insurance manager']]
    .map(([team_name, manager, approval_fixed = false]) => ({ team_name, manager, address: '', approval_fixed, state: 'Active' }));

  /* Tables Scenario rule and Rule action. EXAMPLES: the percentages, actions, teams and approval marks are not approved. An Admin changes them on the screen. */
  const FOUND = 'The ones found', ALL = 'Whole account';
  const task = (action_type, target, team, due_days, sending = 'With approval') => ({ kind: 'Task', action_type, for_whom: Array.isArray(target) ? 'Chosen specialties' : target, specialties: Array.isArray(target) ? target : [], team, due_days, sending });
  const alert = for_whom => ({ kind: 'Alert', for_whom }), ONCE = 'Without approval';
  const rule = (rule_id, name, when, actions, more = {}) => ({ rule_id, name, account: 'Bupa', business_unit: 'AHJ', limit_group: 'OPD', on: true, account_status: '', status_of: 'Now', look_at: '', names: [], above_target_pct: '', average_from: '', patients_below_pct: '', ...when, actions, ...more });
  const status = (account_status, status_of = 'Now') => ({ account_status, status_of }), above = (look_at, above_target_pct, names = []) => ({ look_at, names, above_target_pct });

  const scenario_rules = [
    rule('SR-01', 'Over limit: move campaigns', { ...status('Over limit'), ...above('Specialty', 30, ['Cardiology', 'Orthopedics']) },
      [task('Increase campaign volume', ['Dermatology'], 'Networking', 2, ONCE), task('Offer another date for non-urgent follow-ups', FOUND, 'Contact Center', 1), alert(ALL)]),
    rule('SR-02', 'Expensive specialties above target: fewer campaigns', { ...status('Over limit'), ...above('Specialty', 10, ['Cardiology', 'Internal Medicine', 'Orthopedics']) },
      [task('Decrease campaign volume', FOUND, 'Networking', 2, ONCE), task('Decrease campaign volume', FOUND, 'CRM', 2, ONCE)]),
    rule('SR-03', 'Few patients: invite back', { ...status('Warning'), patients_below_pct: 90 },
      [task('Invite patients who did not come this month', ['Dermatology', 'Family Medicine', 'Ophthalmology'], 'CRM', 2, ONCE)]),
    rule('SR-04', 'Specialty above its target', { ...status('Warning'), ...above('Specialty', 0) }, [task('Review specialty charge', FOUND, 'OPD Coordinators', 3)]),
    rule('SR-05', 'Doctor above the target', { ...status('Warning'), ...above('Doctor', 20) }, [task('Review of requested services', FOUND, 'Medical Audit and Insurance', 3)]),
    /* Alerts only. They take the place of the six subscriptions of today. */
    rule('SR-06', 'Status of the account', status('Warning'), [alert(ALL)]),
    rule('SR-07', 'Expected status of the account', status('Warning', 'Expected'), [alert(ALL)]),
    rule('SR-08', 'Followed specialties above target', above('Specialty', 0, ['Emergency', 'Orthopedics', 'Cardiology', 'OB & GYN']), [alert(FOUND)]),
    rule('SR-09', 'Followed doctor above target', above('Doctor', 0, ['Dr E']), [alert(FOUND)]),
    /* INP and ICU: only the account line. Their specialties and doctors have no target. */
    ...['INP', 'ICU'].flatMap((g, i) => [
      rule(`SR-${10 + i * 2}`, `${g}: status of the account`, status('Warning'), [alert(ALL)], { limit_group: g }),
      rule(`SR-${11 + i * 2}`, `${g}: expected status of the account`, status('Warning', 'Expected'), [alert(ALL)], { limit_group: g })
    ]),
    rule('SR-14', 'INP over the limit a night', status('Over limit'), [task('Check exclusions first, then length of stay', ALL, 'Insurance and Bed Management', 3)], { limit_group: 'INP', on: false })
  ];

  return { settings, settings_values: () => Object.fromEntries(settings.map(s => [s[0], s[3]])), limit_rules, action_types, teams, scenario_rules };
}));
