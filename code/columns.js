/* Insurance Limit Control: from which Dotcare column does each of our columns come?
   Version 1, 28 Dec 2026. DRAFT, tested with invented lines only.

   Two steps:
     fromApi(row, load)   when a load runs: one row of Dotcare → one row of the table Charge line. Nothing is calculated.
     toLine(row, map)     when the page opens: one row of Charge line → one line for engine.js.
   ok = true: seen in two example lines. ok = false: IT must still confirm it. The questions are in OPEN.
   Never add the patient's name, identity number, insurance card, policy number or employer. No figure uses them. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make();
  else root.LimitColumns = make();
}(typeof self === 'undefined' ? this : self, function () {
  'use strict';

  const c = (name, from, ok, use) => ({ name, from, ok, use });
  const COLUMNS = [
    c('line_id', 'ID', true, 'One charge counts once'),
    c('visit_id', 'VisitID', true, 'Visits a patient'),
    c('patient_id', 'PatientCode', true, 'Unique patients, nights'),
    c('visit_date', 'VisitDate', true, 'Check: a service is never before its visit'),
    c('service_at', 'ServiceDate', true, 'Decides the day and the month. The time decides the last room of a day'),
    c('discharge_date', 'PhysicianDischargeDate', true, 'Check: no room night after the discharge'),
    c('contractor_id', 'ContractorID', true, 'Check of the contractor'),
    c('contractor', 'ContractorEnName', true, 'Finds the account'),
    c('hospital', 'EntityID', false, 'Finds the business unit'),
    c('visit_class', 'VisitClassificationID', true, 'OPD, ER or inpatient'),
    c('room_class', 'RoomClassEnName', false, 'ICU or INP'),
    c('specialty', 'Mainevisit', true, 'Main Visit Specialty. The specialty of every service of the visit'),
    c('doctor', 'VisitDoctorName', false, 'The doctor of a charge. PLACEHOLDER: the decision is the doctor who ORDERED the service, and no such column was seen'),
    c('service_code', 'ProductCode', true, 'Exclusion codes, service rows'),
    c('service_name', 'ServiceEnName', true, 'Name on the screen'),
    c('insurer_code', 'ProductContractorCode', false, 'Exclusion codes, if the list of the insurer has these codes'),
    c('category', 'ProductClassification', true, 'Charge by type, medication, room lines'),
    c('quantity', 'Quantity', true, 'Nights of a room line, quantity of a service'),
    c('unit_price', 'UnitPrice', true, 'Medication price rule. One unit, before discount'),
    c('net_amount', 'Price', true, 'Second choice of the amount that counts. The whole line, after discount'),
    c('company_share', 'CompanyShare', true, 'The revenue: the amount that counts'),
    c('patient_share', 'PatientShare', true, 'Check: net amount = company share + patient share'),
    c('tax_amount', 'CompanyTaxAmount', true, 'Check: tax is not inside the company share'),
    c('package_id', 'ServicePackageID', true, 'Package stays'),
    c('package_role', 'PackageRole', true, 'Package stays. "Standalone" = no package'),
    c('diagnosis', 'AllDiagnoses', false, 'Rows by diagnosis. One text, without a code'),
    c('line_check', 'PriceInvalidReason', false, 'Only "Valid Transaction" counts'),
    c('is_paid', 'IsPaid', false, 'Billed or not'),
    c('doc_number', 'DocNumber', false, 'Billed or not'),
    c('statement', 'Statement', false, 'Billed or not')
  ];

  const OPEN = {
    billed: 'Which column means done and billed: IsPaid, DocNumber or Statement? How many days after the service is it filled?',
    doctor: 'Which column has the doctor who ordered the service, and is there a doctor code?',
    cancelled: 'How does a cancelled or refunded line look?',
    room_category: 'Which ProductClassification does a room night have?',
    visit_type: 'Which column says examination, follow-up or one-day case?'
  };

  /* PLACEHOLDER, not a decision: every valid line counts until IT answers. This is the only place to change. */
  const isBilled = row => row.line_check === 'Valid Transaction';

  const empty = v => v === undefined || v === null || v === '';

  /* The key has the load ID, so that a load that stops in the middle changes no old line. */
  function fromApi(api, load) {
    const missing = COLUMNS.filter(x => !(x.from in api)).map(x => x.from);
    if (missing.length) throw new Error('Dotcare did not send: ' + missing.join(', '));
    const row = { line_key: load.load_id + '-' + api.ID, load_id: load.load_id, loaded_on: load.loaded_on };
    for (const x of COLUMNS) row[x.name] = empty(api[x.from]) ? '' : api[x.from];
    return row;
  }

  /* map = the rows of Map source values: { kind, source_value, maps_to }. A value that is not there gives an empty
     department or specialty. engine.js then lets the line wait, and it does not count.
     room_category = the category of a room night. Dotcare puts the room class on EVERY inpatient line, also on a lab test.
     So only a room line may give the room class to engine.js. Without this, 10 ampoules would be 10 nights. */
  function toLine(row, map, room_category) {
    const to = (kind, value) => (map.find(m => m.kind === kind && String(m.source_value) === String(value)) || {}).maps_to || '';
    const visit = to('Visit class', row.visit_class), room = !empty(room_category) && row.category === room_category;
    return {
      line_id: row.line_id, visit_id: row.visit_id, patient_id: row.patient_id, contractor: row.contractor, business_unit: to('Hospital', row.hospital),
      department: visit === 'Inpatient' ? to('Room class', row.room_class) : visit,
      specialty: to('Specialty', row.specialty), doctor: row.doctor, service_code: row.service_code, service_name: row.service_name, category: row.category,
      service_date: String(row.service_at).slice(0, 10), service_time: String(row.service_at).slice(11, 16),
      quantity: Number(row.quantity), unit_price: Number(row.unit_price), net_amount: Number(row.net_amount), company_share: Number(row.company_share),
      room_class: room ? row.room_class : '',
      package_code: !empty(row.package_id) || !empty(row.package_role) && row.package_role !== 'Standalone' ? String(row.package_id || row.package_role) : '',
      main_diagnosis: row.diagnosis, visit_type: '', line_status: 'Active', billed: isBilled(row)
    };
  }

  return { COLUMNS, OPEN, isBilled, fromApi, toLine };
}));
