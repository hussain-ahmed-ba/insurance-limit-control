/* Insurance Limit Control: from which Dotcare column does each of our columns come?
   Version 2, 28 Dec 2026. DRAFT, tested with invented lines only.

   Two steps:
     fromApi(row, load)   when a load runs: one row of Dotcare → one row of the table Service Line. Nothing is calculated.
     toLine(row, map)     when the page opens: one row of Service Line → one line for engine.js.
   Every row that Dotcare sends is done and billed, so there is no check of it.
   ok = true: the name and the use are clear. ok = false: a value must still be confirmed. The questions are in OPEN.
   Never add the patient's name, identity number, insurance card or policy number. No figure uses them. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make();
  else root.LimitColumns = make();
}(typeof self === 'undefined' ? this : self, function () {
  'use strict';

  const c = (name, from, ok, use) => ({ name, from, ok, use });
  const COLUMNS = [
    c('line_id', 'ID', true, 'One charge counts once'),
    c('visit_id', 'VisitID', true, 'Visits a patient, package stays'),
    c('patient_id', 'PatientCode', true, 'Unique patients, nights'),
    c('visit_date', 'VisitDate', true, 'Check: a service is never before its visit'),
    c('service_at', 'ServiceDate', true, 'Decides the day and the month. The time decides the last room of a day'),
    c('discharge_date', 'PhysicianDischargeDate', true, 'Check: no room night after the discharge. Fixed rule FR-6: is the patient still here?'),
    c('contractor', 'ContractorEnName', true, 'Finds the account and the insurer'),
    c('client_name', 'ContractorClientEnName', true, 'Saved only. No figure uses it'),
    c('hospital', 'EntityID', false, 'Finds the business unit'),
    c('visit_class', 'VisitClassification', false, 'OPD, ER or inpatient, as a text'),
    c('room_class', 'RoomClassEnName', false, 'ICU or INP'),
    c('specialty', 'Mainevisit', true, 'Main Visit Specialty. The specialty of every service of the visit'),
    c('service_specialty', 'SpecialtyEnName', true, 'Saved only. The figures use Main Visit Specialty'),
    c('visit_doctor', 'VisitDoctorName', true, 'The doctor of a charge in OPD and ER'),
    c('admitted_doctor', 'AdmittedDoctorEnName', true, 'The doctor of a charge in INP and ICU'),
    c('service_id', 'ServiceID', true, 'Saved only. The number of the service in Dotcare'),
    c('service_code', 'ProductCode', true, 'Exclusion codes, service rows'),
    c('service_name', 'ServiceEnName', true, 'Name on the screen'),
    c('insurer_code', 'ProductContractorCode', true, 'Saved only. Needed if the exclusion list has the codes of the insurer'),
    c('insurer_service_name', 'ProductContractorEnName', true, 'Saved only. Name of the service at the insurer'),
    c('category', 'ProductClassification', false, 'Charge by type, medication, room nights'),
    c('quantity', 'Quantity', true, 'Nights of a room line, quantity of a service'),
    c('unit_price', 'UnitPrice', true, 'Medication price rule in INP and ICU. One unit'),
    c('company_share', 'CompanyShare', true, 'The amount that counts. The whole line'),
    c('package_id', 'ServicePackageID', true, 'Saved only. No figure uses it'),
    c('diagnosis', 'AllDiagnoses', true, 'Rows by diagnosis. One text, without a code')
  ];

  const OPEN = {
    cancelled: 'How does a cancelled or refunded line look?',
    visit_class: 'Which texts does VisitClassification have for OPD, ER and inpatient?',
    codes: 'Is ProductCode the code of the exclusion list?',
    visit_type: 'Which column says examination or follow-up?'
  };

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
     settings.room_service = the service name of a room night. Dotcare puts the room class on EVERY inpatient line, also on a lab test.
     So only a room line may make a night. Without this, 10 ampoules would be 10 nights. */
  function toLine(row, map, settings) {
    const same = t => String(t ?? '').trim().toUpperCase();
    const to = (kind, value) => (map.find(m => m.kind === kind && String(m.source_value) === String(value)) || {}).maps_to || '';
    const visit = to('Visit class', row.visit_class), inpatient = visit === 'Inpatient';
    const room = inpatient && same(settings.room_service) !== '' && same(row.service_name) === same(settings.room_service);
    const pack = inpatient && (same(settings.package_category) && same(row.category) === same(settings.package_category) || map.some(m => m.kind === 'Package code' && same(m.source_value) === same(row.service_code) && same(m.maps_to) === 'PACKAGE'));
    return {
      line_id: row.line_id, visit_id: row.visit_id, patient_id: row.patient_id, contractor: row.contractor, business_unit: to('Hospital', row.hospital),
      department: inpatient ? to('Room class', row.room_class) : visit,
      specialty: to('Specialty', row.specialty), doctor: inpatient ? row.admitted_doctor : row.visit_doctor, service_code: row.service_code, service_name: row.service_name, category: row.category,
      service_date: String(row.service_at).slice(0, 10), service_time: String(row.service_at).slice(11, 16),
      quantity: Number(row.quantity), unit_price: Number(row.unit_price), company_share: Number(row.company_share),
      room, room_class: room ? row.room_class : '',
      package_code: pack ? row.service_code || 'No code' : '',
      discharge_date: row.discharge_date, main_diagnosis: row.diagnosis, visit_type: '', line_status: 'Active'
    };
  }

  return { COLUMNS, OPEN, fromApi, toLine };
}));
