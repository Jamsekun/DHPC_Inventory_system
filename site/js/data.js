/* Sample data only. This is not the spreadsheet and not the inventory record.
   Replace the arrays below. Every card, table, and chart reads this file.

   inventory fields: id, name, category, qty, reorder, priorQty
     qty 0 is Out. qty at or below reorder is Low. Otherwise In stock.
     priorQty is last month's quantity, used only for the total-items trend.
   repairs fields: unitId, issue, dateIn, dateClosed, status, technician, notes
     status must be Pending, In progress, Fixed, or Unrepairable.
     dateIn and dateClosed are YYYY-MM-DD. Leave dateClosed "" while open.
     "Repaired this month" counts Fixed rows whose dateClosed is this month.
   When sample is true, "this month" follows the latest date in this file
   so the sample stays readable after December 2026.
   Set sample to false when the dates are live. The page then uses today's date.
*/
window.DHPC_DATA = {
  sample: true,
  notice: "Sample data. The spreadsheet is not connected. These figures are not the inventory record.",
  inventory: [
    { id: "SAMPLE-MOT-01", name: "Drive motor", category: "Motors", qty: 24, reorder: 8, priorQty: 20 },
    { id: "SAMPLE-MOT-02", name: "Servo motor", category: "Motors", qty: 5, reorder: 8, priorQty: 9 },
    { id: "SAMPLE-MOT-03", name: "Wheel hub", category: "Motors", qty: 0, reorder: 4, priorQty: 2 },
    { id: "SAMPLE-SEN-01", name: "Line sensor", category: "Sensors", qty: 40, reorder: 10, priorQty: 36 },
    { id: "SAMPLE-SEN-02", name: "Distance sensor", category: "Sensors", qty: 3, reorder: 6, priorQty: 7 },
    { id: "SAMPLE-SEN-03", name: "IMU board", category: "Sensors", qty: 15, reorder: 5, priorQty: 15 },
    { id: "SAMPLE-CTL-01", name: "Main controller", category: "Controllers", qty: 18, reorder: 6, priorQty: 14 },
    { id: "SAMPLE-CTL-02", name: "Power board", category: "Controllers", qty: 2, reorder: 4, priorQty: 4 },
    { id: "SAMPLE-CTL-03", name: "USB link", category: "Controllers", qty: 0, reorder: 5, priorQty: 1 }
  ],
  repairs: [
    { unitId: "SAMPLE-LB-001", issue: "Drive motor stalls", dateIn: "2026-07-08", dateClosed: "2026-07-12", status: "Fixed", technician: "Sample Tech A", notes: "Sample note: motor reseated." },
    { unitId: "SAMPLE-LB-002", issue: "Sensor not detected", dateIn: "2026-07-19", dateClosed: "2026-07-21", status: "Fixed", technician: "Sample Tech B", notes: "Sample note: cable reseated." },
    { unitId: "SAMPLE-LB-003", issue: "Controller will not boot", dateIn: "2026-08-04", dateClosed: "2026-08-09", status: "Fixed", technician: "Sample Tech A", notes: "Sample note: power board swapped in the sample only." },
    { unitId: "SAMPLE-LB-004", issue: "Drive motor stalls", dateIn: "2026-08-15", dateClosed: "2026-08-18", status: "Unrepairable", technician: "Sample Tech B", notes: "Sample note: marked unrepairable in the sample." },
    { unitId: "SAMPLE-LB-005", issue: "Cable intermittent", dateIn: "2026-08-26", dateClosed: "2026-08-28", status: "Fixed", technician: "Sample Tech A", notes: "Sample note: cable replaced in the sample only." },
    { unitId: "SAMPLE-LB-006", issue: "Sensor not detected", dateIn: "2026-09-11", dateClosed: "2026-09-14", status: "Fixed", technician: "Sample Tech B", notes: "Sample note: sensor port cleaned." },
    { unitId: "SAMPLE-LB-007", issue: "Drive motor stalls", dateIn: "2026-10-02", dateClosed: "2026-10-06", status: "Fixed", technician: "Sample Tech A", notes: "Sample note: motor swapped in the sample only." },
    { unitId: "SAMPLE-LB-008", issue: "Controller will not boot", dateIn: "2026-10-09", dateClosed: "2026-10-13", status: "Fixed", technician: "Sample Tech B", notes: "Sample note: controller reseated." },
    { unitId: "SAMPLE-LB-009", issue: "Drive motor stalls", dateIn: "2026-10-18", dateClosed: "2026-10-22", status: "Fixed", technician: "Sample Tech A", notes: "Sample note: gear checked." },
    { unitId: "SAMPLE-LB-010", issue: "Cable intermittent", dateIn: "2026-10-27", dateClosed: "2026-10-30", status: "Unrepairable", technician: "Sample Tech B", notes: "Sample note: harness damaged in the sample." },
    { unitId: "SAMPLE-LB-011", issue: "Drive motor stalls", dateIn: "2026-11-06", dateClosed: "2026-11-10", status: "Fixed", technician: "Sample Tech A", notes: "Sample note: gear aligned." },
    { unitId: "SAMPLE-LB-012", issue: "Sensor not detected", dateIn: "2026-11-20", dateClosed: "", status: "In progress", technician: "Sample Tech B", notes: "Sample note: still open." },
    { unitId: "SAMPLE-LB-013", issue: "Drive motor stalls", dateIn: "2026-12-02", dateClosed: "", status: "In progress", technician: "Sample Tech A", notes: "Sample note: waiting on a sample part." },
    { unitId: "SAMPLE-LB-014", issue: "Controller will not boot", dateIn: "2026-12-05", dateClosed: "", status: "Pending", technician: "Sample Tech B", notes: "Sample note: not started." },
    { unitId: "SAMPLE-LB-015", issue: "Sensor not detected", dateIn: "2026-12-01", dateClosed: "2026-12-07", status: "Fixed", technician: "Sample Tech A", notes: "Sample note: closed this month." },
    { unitId: "SAMPLE-LB-016", issue: "Controller will not boot", dateIn: "2026-11-28", dateClosed: "2026-12-08", status: "Fixed", technician: "Sample Tech B", notes: "Sample note: closed this month." }
  ]
};
