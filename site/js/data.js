/* Sample data only. This is not the spreadsheet and not the inventory record.
   Replace the arrays below. Every card, table, and chart reads this file.

   inventory fields: id, name, category, qty, reorder, priorQty, uom
     category is Components or Materials.
     Components are Leanbot parts. uom is "" because they have no unit.
     Materials are office materials. uom is the unit (rolls, pieces, sets).
     qty 0 is Out. qty at or below reorder is Low. Otherwise In stock.
     priorQty is last month's quantity, used only for the stock trend.
   repairs fields: unitId, issue, dateIn, dateClosed, status, technician, notes
     status must be Pending, In progress, Fixed, or Unrepairable.
     dateIn and dateClosed are YYYY-MM-DD. Leave dateClosed "" while open.
     "Repaired this month" counts Fixed rows whose dateClosed is this month.
   When sample is true, "this month" follows the latest date in this file
   so the sample stays readable after December 2026.
   Set sample to false when the dates are live. The page then uses today's date.
   leanbots fields: serialNumber, kitType, version, yearArrived,
     deployability, currentStatus, overallCondition, events
     deployability is Deployable, Not Deployable, or Already Deployed.
     currentStatus is In Storage, Deployed, Borrowed, Under Repair, or Retired.
     overallCondition is Functional, Defective, or Incomplete.
     events are { date: YYYY-MM-DD, note }. The history timeline reads this list.
     Dates and notes are sample text. They are not rows from a checking workbook.
*/
window.DHPC_DATA = {
  sample: true,
  notice: "Sample lists on this page. These figures are not the inventory record. Posts use the spreadsheet and web app named in the connection box.",
  inventory: [
    { id: "SAMPLE-CMP-01", name: "Arduino Nano", category: "Components", qty: 12, damaged: 2, location: "Blue cabinet", reorder: 4, priorQty: 10, uom: "" },
    { id: "SAMPLE-CMP-02", name: "Left Servo", category: "Components", qty: 8, damaged: 0, location: "", reorder: 4, priorQty: 8, uom: "" },
    { id: "SAMPLE-CMP-03", name: "Right Servo", category: "Components", qty: 8, reorder: 4, priorQty: 8, uom: "" },
    { id: "SAMPLE-CMP-04", name: "RGB LEDs", category: "Components", qty: 20, reorder: 6, priorQty: 18, uom: "" },
    { id: "SAMPLE-CMP-05", name: "Ultrasonic Sensor HC-SR04", category: "Components", qty: 6, reorder: 4, priorQty: 6, uom: "" },
    { id: "SAMPLE-CMP-06", name: "Stepper Motor Left", category: "Components", qty: 3, reorder: 4, priorQty: 5, uom: "" },
    { id: "SAMPLE-CMP-07", name: "Stepper Motor Right", category: "Components", qty: 6, reorder: 4, priorQty: 4, uom: "" },
    { id: "SAMPLE-CMP-08", name: "IR Sensors (8x) ITR20001/T", category: "Components", qty: 10, reorder: 4, priorQty: 10, uom: "" },
    { id: "SAMPLE-CMP-09", name: "Bluetooth Module HC-05", category: "Components", qty: 7, reorder: 3, priorQty: 7, uom: "" },
    { id: "SAMPLE-CMP-10", name: "Color & Gesture Sensor APDS-9960", category: "Components", qty: 4, reorder: 2, priorQty: 3, uom: "" },
    { id: "SAMPLE-CMP-11", name: "Sound Sensor MAX4466", category: "Components", qty: 5, reorder: 2, priorQty: 5, uom: "" },
    { id: "SAMPLE-CMP-12", name: "Gyro Sensor MPU6050", category: "Components", qty: 4, reorder: 2, priorQty: 4, uom: "" },
    { id: "SAMPLE-CMP-13", name: "WiFi Module ESP-01S", category: "Components", qty: 6, reorder: 2, priorQty: 6, uom: "" },
    { id: "SAMPLE-CMP-14", name: "Soil Moisture Sensor HW-390", category: "Components", qty: 3, reorder: 2, priorQty: 3, uom: "" },
    { id: "SAMPLE-CMP-15", name: "Temperature & Humidity Sensor BME/BMP280 (0x76, A4/A5)", category: "Components", qty: 2, reorder: 2, priorQty: 2, uom: "" },
    { id: "SAMPLE-CMP-16", name: "Pulse Oximeter MAX30102", category: "Components", qty: 3, reorder: 1, priorQty: 2, uom: "" },
    { id: "SAMPLE-CMP-17", name: "OLED Display SSD1306 128\u00d764 I2C", category: "Components", qty: 4, reorder: 2, priorQty: 4, uom: "" },
    { id: "SAMPLE-CMP-18", name: "Motion Detector HC-SR501", category: "Components", qty: 3, reorder: 2, priorQty: 3, uom: "" },
    { id: "SAMPLE-CMP-19", name: "IOT Extension", category: "Components", qty: 5, reorder: 2, priorQty: 5, uom: "" },
    { id: "SAMPLE-CMP-20", name: "Type C Converter", category: "Components", qty: 9, reorder: 4, priorQty: 9, uom: "" },
    { id: "SAMPLE-CMP-21", name: "Download Cable", category: "Components", qty: 11, reorder: 4, priorQty: 11, uom: "" },
    { id: "SAMPLE-CMP-22", name: "Red Remover", category: "Components", qty: 6, reorder: 2, priorQty: 6, uom: "" },
    { id: "SAMPLE-CMP-23", name: "Power Bank", category: "Components", qty: 4, reorder: 2, priorQty: 4, uom: "" },
    { id: "SAMPLE-CMP-24", name: "Main Board", category: "Components", qty: 4, reorder: 2, priorQty: 3, uom: "" },
    { id: "SAMPLE-CMP-25", name: "Power Meter", category: "Components", qty: 2, reorder: 1, priorQty: 2, uom: "" },
    { id: "SAMPLE-CMP-26", name: "Lithium Battery 3.2V", category: "Components", qty: 0, reorder: 6, priorQty: 4, uom: "" },
    { id: "SAMPLE-CMP-27", name: "Power Button", category: "Components", qty: 14, reorder: 4, priorQty: 14, uom: "" },
    { id: "SAMPLE-MAT-01", name: "Masking Tape", category: "Materials", qty: 8, damaged: 1, location: "Blue cabinet", reorder: 2, priorQty: 8, uom: "rolls" },
    { id: "SAMPLE-MAT-02", name: "Packaging Tape", category: "Materials", qty: 6, reorder: 2, priorQty: 5, uom: "rolls" },
    { id: "SAMPLE-MAT-03", name: "Double Sided Tape", category: "Materials", qty: 4, reorder: 2, priorQty: 4, uom: "rolls" },
    { id: "SAMPLE-MAT-04", name: "Ballpen", category: "Materials", qty: 3, reorder: 12, priorQty: 20, uom: "pieces" },
    { id: "SAMPLE-MAT-05", name: "AIROC 2025 Field Model Kits", category: "Materials", qty: 2, reorder: 1, priorQty: 2, uom: "sets" },
    { id: "SAMPLE-MAT-06", name: "AIROC 2026 Field Model Kits", category: "Materials", qty: 2, reorder: 1, priorQty: 1, uom: "sets" },
    { id: "SAMPLE-MAT-07", name: "Green Jenga Block", category: "Materials", qty: 40, reorder: 10, priorQty: 40, uom: "pieces" },
    { id: "SAMPLE-MAT-08", name: "Blue Jenga Block", category: "Materials", qty: 36, reorder: 10, priorQty: 36, uom: "pieces" },
    { id: "SAMPLE-MAT-09", name: "Dgital Nexus Tarp 4x4 (FT 2024)", category: "Materials", qty: 2, reorder: 1, priorQty: 1, uom: "pieces" },
    { id: "SAMPLE-MAT-10", name: "Number Grid 2x4", category: "Materials", qty: 2, reorder: 1, priorQty: 2, uom: "pieces" },
    { id: "SAMPLE-MAT-11", name: "Line Follower 2x4", category: "Materials", qty: 2, reorder: 1, priorQty: 2, uom: "pieces" },
    { id: "SAMPLE-MAT-12", name: "Mars Line Follower 2x4", category: "Materials", qty: 2, reorder: 1, priorQty: 1, uom: "pieces" },
    { id: "SAMPLE-MAT-13", name: "Terra Protocol Tarp 4x4 (FT 2025)", category: "Materials", qty: 2, reorder: 1, priorQty: 1, uom: "pieces" },
    { id: "SAMPLE-MAT-14", name: "Smart AgricultureTarp 2x4", category: "Materials", qty: 2, reorder: 1, priorQty: 1, uom: "pieces" },
    { id: "SAMPLE-MAT-15", name: "ACSI + DHPC Banner", category: "Materials", qty: 2, reorder: 1, priorQty: 1, uom: "pieces" },
    { id: "SAMPLE-MAT-16", name: "Line follow AgricultureTarp 2x4", category: "Materials", qty: 2, reorder: 1, priorQty: 1, uom: "pieces" },
    { id: "SAMPLE-MAT-17", name: "DHPC Banner", category: "Materials", qty: 2, reorder: 1, priorQty: 2, uom: "pieces" },
    { id: "SAMPLE-MAT-18", name: "Smart Parking Tarp 2x4", category: "Materials", qty: 2, reorder: 1, priorQty: 1, uom: "pieces" },
    { id: "SAMPLE-MAT-19", name: "Brochure DHPC 2025 version", category: "Materials", qty: 18, reorder: 10, priorQty: 24, uom: "pieces" }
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
  ],
  leanbots: [
    { serialNumber: "SAMPLE-LB-001", kitType: "Standard Kit", version: "V1", yearArrived: "2024", deployability: "Deployable", currentStatus: "In Storage", overallCondition: "Functional", remarks: "Sample note: in a broken box. Not turning on, but charging. No gripper foam. No frame tool. No battery. This sample line is long on purpose.", events: [{ date: "2025-07-03", note: "Sample note: from an unopened box. No batteries." }, { date: "2026-02-17", note: "Sample note: added a sample sensor." }] },
    { serialNumber: "SAMPLE-LB-002", kitType: "Advanced kit", version: "V2", yearArrived: "2025", acquisitionDate: "2024-12-15", currentPhysicalLocationId: "Miriam College", assignedSchoolId: "Miriam College", deployability: "Already Deployed", currentStatus: "Deployed", overallCondition: "Functional", events: [{ date: "2026-01-12", note: "Sample note: received at a DHPC place." }, { date: "2026-07-19", note: "Sample note: sensor cable reseated." }] },
    { serialNumber: "SAMPLE-LB-003", kitType: "IoT kit", version: "V3", yearArrived: "2026", acquisitionDate: "2026-03-04", currentPhysicalLocationId: "Optimus Office", assignedSchoolId: "Miriam College", deployability: "Already Deployed", currentStatus: "Under Repair", overallCondition: "Defective", events: [{ date: "2026-03-04", note: "Sample note: registered as office stock." }, { date: "2026-08-04", note: "Sample note: power board swapped in the sample only." }] },
    { serialNumber: "SAMPLE-LB-004", kitType: "Standard Kit", version: "V1", yearArrived: "2024", deployability: "Not Deployable", currentStatus: "In Storage", overallCondition: "Defective", events: [{ date: "2026-08-18", note: "Sample note: marked unrepairable in the sample." }] },
    { serialNumber: "SAMPLE-LB-005", kitType: "Advanced kit", version: "V2", yearArrived: "2025", acquisitionDate: "2025-06-01", currentPhysicalLocationId: "Gracel Christian College", assignedSchoolId: "Gracel Christian College", deployability: "Already Deployed", currentStatus: "Deployed", overallCondition: "Functional", events: [{ date: "2026-08-28", note: "Sample note: cable replaced in the sample only." }] },
    { serialNumber: "SAMPLE-LB-006", kitType: "IoT kit", version: "V3", yearArrived: "2025", deployability: "Deployable", currentStatus: "In Storage", overallCondition: "Functional", events: [{ date: "2026-09-14", note: "Sample note: sensor port cleaned." }] },
    { serialNumber: "SAMPLE-LB-007", kitType: "Standard Kit", version: "V2", yearArrived: "2026", acquisitionDate: "2026-02-01", currentPhysicalLocationId: "San Beda College", assignedSchoolId: "San Beda College", deployability: "Already Deployed", currentStatus: "Deployed", overallCondition: "Functional", events: [{ date: "2026-10-06", note: "Sample note: motor swapped in the sample only." }] },
    { serialNumber: "SAMPLE-LB-008", kitType: "Advanced kit", version: "V1", yearArrived: "2024", deployability: "Not Deployable", currentStatus: "Retired", overallCondition: "Defective", events: [{ date: "2026-10-13", note: "Sample note: controller reseated." }] },
    { serialNumber: "SAMPLE-LB-009", kitType: "IoT kit", version: "V2", yearArrived: "2026", deployability: "Deployable", currentStatus: "Borrowed", overallCondition: "Functional", events: [{ date: "2026-10-22", note: "Sample note: gear checked." }] },
    { serialNumber: "SAMPLE-LB-010", kitType: "Standard Kit", version: "V3", yearArrived: "2025", acquisitionDate: "2025-08-01", currentPhysicalLocationId: "Optimus Office", assignedSchoolId: "Bestlink College", deployability: "Already Deployed", currentStatus: "Deployed", overallCondition: "Functional", events: [{ date: "2026-10-30", note: "Sample note: harness damaged in the sample." }] },
    { serialNumber: "SAMPLE-LB-011", kitType: "Advanced kit", version: "V3", yearArrived: "2026", deployability: "Deployable", currentStatus: "In Storage", overallCondition: "Functional", events: [{ date: "2026-11-10", note: "Sample note: gear aligned." }] },
    { serialNumber: "SAMPLE-LB-012", kitType: "Standard Kit", version: "V2", yearArrived: "2025", acquisitionDate: "2025-11-20", currentPhysicalLocationId: "Optimus Office", assignedSchoolId: "Bestlink College", deployability: "Already Deployed", currentStatus: "Under Repair", overallCondition: "Defective", events: [{ date: "2026-11-20", note: "Sample note: repair still open." }] },
    { serialNumber: "SAMPLE-LB-013", kitType: "IoT kit", version: "V1", yearArrived: "2024", acquisitionDate: "2024-12-02", currentPhysicalLocationId: "Mapua University", assignedSchoolId: "Mapua University", deployability: "Already Deployed", currentStatus: "Deployed", overallCondition: "Incomplete", events: [{ date: "2026-12-02", note: "Sample note: waiting on a sample part." }] },
    { serialNumber: "SAMPLE-LB-014", kitType: "Standard Kit", version: "V3", yearArrived: "2026", deployability: "Deployable", currentStatus: "In Storage", overallCondition: "Functional", events: [{ date: "2026-12-05", note: "Sample note: not started." }] },
    { serialNumber: "SAMPLE-LB-015", kitType: "Advanced kit", version: "V2", yearArrived: "2025", acquisitionDate: "2025-12-07", currentPhysicalLocationId: "Harrell Horne Integrated School", assignedSchoolId: "Harrell Horne Integrated School", deployability: "Already Deployed", currentStatus: "Deployed", overallCondition: "Functional", events: [{ date: "2026-12-07", note: "Sample note: closed this month." }] },
    { serialNumber: "SAMPLE-LB-016", kitType: "IoT kit", version: "V3", yearArrived: "2026", deployability: "Not Deployable", currentStatus: "In Storage", overallCondition: "Defective", events: [{ date: "2026-12-08", note: "Sample note: closed this month." }] }
  ]
};
