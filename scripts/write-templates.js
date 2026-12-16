/* Writes the three Excel templates the page downloads.
   ExcelJS produces a workbook Excel will open. The page does not build these files. */
const fs = require("fs");
const path = require("path");
const repair = require("../site/js/repair-bulk.js");

let ExcelJS = null;
try {
  ExcelJS = require("exceljs");
} catch (err) {
  ExcelJS = null;
}

const OUT = path.join(__dirname, "..", "site", "templates");
const ROWS = 40;
const PLACES = ["Black Box A", "Black Box B", "Brown Box A", "James room"];
const SCHOOLS = [
  "International Christian Academy",
  "MGC New Life Christian Academy",
  "Fortridge Asian School",
  "Merry Sunshine Montessori School",
  "Berean Crosspointe International (BCI)",
  "Miriam College",
  "Gracel Christian College Foundation",
  "Victoria Heights School - Manila",
  "Thy Covenant Montessori School",
  "Harrell Horne Integrated School",
  "The Little Farm House Holistic Education and Development Center",
  "The Manila Times College of Subic",
  "United Christian Academy",
  "Bestlink College of the Philippines",
  "San Lorenzo School of Polomolok",
  "Davao Doctor's College",
  "Harmony Heights Montessori",
  "The College of Maasin",
  "SJC",
  "San Vicente Parochial School",
  "San Beda College Alabang",
  "St. Paul College Pasig"
];
const PARTNERS = [
  "OITC (OPTIMUS)",
  "DHPC (Digital Hub PH Corp)",
  "ACSI (Association of Christian School International)",
  "TGSI (The Gifted Solutions Inc.)"
];
const LOCATIONS = PLACES.concat(SCHOOLS);
const KITS = ["Standard Kit", "Advanced kit", "IoT kit"];
const VERSIONS = ["V1", "V2", "V3"];
const SALES = ["Sold", "Leased", "N/A"];
const UOMS = ["Boxes", "pieces", "sets", "packs", "rolls", "meters", "liters"];
const MATERIAL_TYPES = [
  "Receiving",
  "Releasing",
  "Good-condition returns",
  "Damaged returns",
  "Recording newly damaged stock",
  "Damaged stock disposal",
  "Stock adjustments",
  "Opening balances"
];
const MOVEMENTS = [
  "Receiving new Leanbots",
  "Delivery to schools/business partners",
  "Borrowing for events, demonstrations or temporary use",
  "Returning borrowed Leanbots",
  "Pull-out",
  "Repair/maintenance",
  "Repair will not be attempted again",
  "Retirement/disposal",
  "Transfer between schools, offices, or storage locations"
];

function columnLetter(index) {
  let name = "";
  let n = index;
  while (n > 0) {
    const rem = (n - 1) % 26;
    name = String.fromCharCode(65 + rem) + name;
    n = Math.floor((n - 1) / 26);
  }
  return name;
}

async function writeTemplate(fileName, sheetName, columns, notes) {
  const book = new ExcelJS.Workbook();
  book.creator = "DHPC Inventory";
  const sheet = book.addWorksheet(sheetName, {
    views: [{ state: "frozen", ySplit: 1, activeCell: "A2" }]
  });
  const lists = book.addWorksheet("Lists", { state: "hidden" });
  const how = book.addWorksheet("How to fill");
  let listColumn = 1;

  columns.forEach(function (column, index) {
    const header = sheet.getCell(1, index + 1);
    header.value = column.header;
    header.font = { bold: true, color: { argb: "FFFFFFFF" }, name: "Calibri", size: 11 };
    header.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1D4ED8" } };
    const width = Math.min(36, Math.max(14, column.header.length + 2));
    sheet.getColumn(index + 1).width = width;
    if (column.text) sheet.getColumn(index + 1).numFmt = "@";
    if (!column.list || !column.list.length) return;
    column.list.forEach(function (value, row) {
      lists.getCell(row + 1, listColumn).value = value;
    });
    const letter = columnLetter(listColumn);
    const target = columnLetter(index + 1);
    sheet.dataValidations.add(target + "2:" + target + (ROWS + 1), {
      type: "list",
      allowBlank: true,
      formulae: ["Lists!$" + letter + "$1:$" + letter + "$" + column.list.length],
      showErrorMessage: true,
      errorStyle: "warning",
      errorTitle: "Choose from the list",
      error: "Pick a value from the dropdown."
    });
    listColumn += 1;
  });

  notes.forEach(function (line, index) {
    how.getCell(index + 1, 1).value = line;
  });
  how.getColumn(1).width = 110;

  const file = path.join(OUT, fileName);
  await book.xlsx.writeFile(file);
  console.log(fileName);
}

function registerSpec() {
  return {
    sheetName: "Register",
    columns: [
      { header: "Serial Number", text: true },
      { header: "Kit Type", list: KITS },
      { header: "Version", list: VERSIONS },
      { header: "Acquisition Date", text: true },
      { header: "Sold or Leased", list: SALES },
      { header: "Physical Location", list: LOCATIONS },
      { header: "Assigned School", list: SCHOOLS },
      { header: "Assigned Business Partner", list: PARTNERS },
      { header: "Remarks" }
    ],
    notes: [
      "One row is one new Leanbot. Leave unused rows blank.",
      "Serial Number cells are text. Type 000000 with the zeros.",
      "Kit Type, Version, Sold or Leased, location, school, and partner use the dropdowns.",
      "Acquisition Date is required. Type yyyy-mm-dd, such as 2026-03-15. Year Arrived on the sheet is that year.",
      "Version must be V1, V2, or V3.",
      "Sold or Leased must be Sold, Leased, or N/A.",
      "Do not add a column."
    ]
  };
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  if (!ExcelJS) {
    const sheets = require("../site/js/sheet-template.js");
    if (process.argv.indexOf("--stock") === -1) {
      const spec = registerSpec();
      fs.writeFileSync(path.join(OUT, "leanbot-register-template.xlsx"), Buffer.from(sheets.workbook(spec)));
      console.log("leanbot-register-template.xlsx");
      console.log("exceljs is not installed, so the movement and checking templates were left as they are.");
      return;
    }
    [
      {
        file: "component-stock-template.xlsx",
        spec: {
          sheetName: "Components",
          columns: [
            { header: "Action", list: ["Create", "Update quantity", "Deactivate", "Dispose", "Mark damaged"] },
            { header: "Component Name" },
            { header: "Quantity" },
            { header: "Minimum" },
            { header: "Location" },
            { header: "Direction", list: ["Increase", "Decrease"] },
            { header: "Stock Bucket", list: ["Usable", "Damaged"] },
            { header: "Reason" },
            { header: "Remarks" }
          ],
          notes: [
            "One row is one part. Leave unused rows blank.",
            "Action is Create, Update quantity, Deactivate, Dispose, or Mark damaged.",
            "Create needs Component Name and Quantity. Quantity 0 is allowed. Minimum and Location can be blank.",
            "Create stores Location. A later quantity row leaves the stored location alone.",
            "Update quantity needs Component Name, Quantity, Direction, and Reason. Stock Bucket is Usable or Damaged. A blank bucket changes usable.",
            "Two quantity rows in this file are one post. If either row fails, nothing is written.",
            "Dispose decreases damaged only. Mark damaged decreases usable and increases damaged by the same quantity. Both need a reason.",
            "Deactivate keeps the row. On hand does not change.",
            "One bad row writes nothing. Uploading the same file again does not post it twice.",
            "Do not add a column."
          ]
        }
      },
      {
        file: "materials-stock-template.xlsx",
        spec: {
          sheetName: "Materials",
          columns: [
            { header: "Action", list: ["Create", "Edit record", "Deactivate", "Post stock"] },
            { header: "Material ID", text: true },
            { header: "Material Name" },
            { header: "Unit of Measurement", list: UOMS },
            { header: "Minimum" },
            { header: "Location", list: PLACES },
            { header: "Opening usable" },
            { header: "Transaction Type", list: MATERIAL_TYPES },
            { header: "Quantity" },
            { header: "Stock Bucket", list: ["Usable", "Damaged"] },
            { header: "Direction", list: ["Increase", "Decrease"] },
            { header: "Received from / Released to" },
            { header: "Reason" },
            { header: "From storage", list: ["Yes", "No"] },
            { header: "Allow similar name", list: ["Yes", "No"] },
            { header: "Remarks" }
          ],
          notes: [
            "One row is one material change or one stock line. Leave unused rows blank.",
            "Create needs Material Name and Unit of Measurement. Leave Material ID blank. The sheet assigns MAT-0001.",
            "Opening usable is optional. It posts one opening balance and becomes Beginning Stock.",
            "Edit record and Deactivate need the Material ID. The id does not change. The unit cannot change after the first stock line.",
            "Deactivate keeps the row. A new stock line is then refused.",
            "Post stock needs Material ID, Transaction Type, and Quantity. Use the eight types in the dropdown.",
            "Stock adjustments need a Reason and a Direction. Opening balances and adjustments need a Stock Bucket.",
            "From storage Yes applies only to Recording newly damaged stock. It also subtracts usable stock.",
            "Location is a DHPC storage place, not a school or a partner.",
            "One bad row writes nothing. Uploading the same file again does not post it twice.",
            "Do not add a column."
          ]
        }
      }
    ].forEach(function (entry) {
      fs.writeFileSync(path.join(OUT, entry.file), Buffer.from(sheets.workbook(entry.spec)));
      console.log(entry.file);
    });
    return;
  }
  if (process.argv.indexOf("--stock") === -1) {
  const register = registerSpec();
  await writeTemplate("leanbot-register-template.xlsx", register.sheetName, register.columns, register.notes);
  await writeTemplate("leanbot-movement-template.xlsx", "Movement", [
    { header: "Movement Type", list: MOVEMENTS },
    { header: "Serial Number", text: true },
    { header: "Transaction Date", text: true },
    { header: "New Physical Location", list: LOCATIONS },
    { header: "New Assigned School", list: SCHOOLS },
    { header: "New Assigned Business Partner", list: PARTNERS },
    { header: "Sold or Leased", list: SALES },
    { header: "End business partner", list: ["Yes", "No"] },
    { header: "Reference Document" },
    { header: "Remarks" }
  ], [
    "One row is one Leanbot. Leave unused rows blank.",
    "Movement type, location, school, partner, Sold or Leased, and End business partner use the dropdowns.",
    "Sold or Leased is for Delivery. A delivery away from a DHPC place must be Sold or Leased. A delivery back to a DHPC place may be N/A. Leave it blank on other movements.",
    "Type the date as yyyy-mm-dd. A blank date is allowed.",
    "End business partner Yes clears the school and the partner and moves the Leanbot to DHPC storage.",
    "Rows with the same movement type and the same date are sent together.",
    "Do not add a column."
  ]);
  await writeTemplate("leanbot-repair-checking.xlsx", "Checking", repair.columns.map(function (header) {
    if (header === "Version") return { header: header, list: repair.versions };
    if (header === "Outcome *") return { header: header, list: repair.outcomes };
    if (header === "Visit Location *") return { header: header, list: LOCATIONS };
    if (header === "Inspection Date") return { header: header, text: true };
    if (repair.parts.indexOf(header) !== -1) return { header: header, list: repair.partChoices };
    if (header === "Leanbot Serial No.") return { header: header, text: true };
    return { header: header };
  }), [
    "One row is one repair. Leave unused rows blank.",
    "Leanbot Serial No. stays text. Type 000000 with the zeros.",
    "Version must be V1, V2, or V3.",
    "Inspection Date is optional. Type dd/mm/yyyy. A blank date uses the day the file is posted.",
    "Outcome and Visit Location are required. Use the dropdowns.",
    "Inspected records the check only. Location, Sold or Leased, and Repair Status stay as they are.",
    "Each part column uses the dropdown.",
    "Do not add a column."
  ]);
  }
  await writeTemplate("component-stock-template.xlsx", "Components", [
    { header: "Action", list: ["Create", "Update quantity", "Deactivate", "Dispose", "Mark damaged"] },
    { header: "Component Name" },
    { header: "Quantity" },
    { header: "Minimum" },
    { header: "Location" },
    { header: "Direction", list: ["Increase", "Decrease"] },
    { header: "Stock Bucket", list: ["Usable", "Damaged"] },
    { header: "Reason" },
    { header: "Remarks" }
  ], [
    "One row is one part. Leave unused rows blank.",
    "Action is Create, Update quantity, Deactivate, Dispose, or Mark damaged.",
    "Create needs Component Name and Quantity. Quantity 0 is allowed. Minimum and Location can be blank.",
    "Create stores Location. A later quantity row leaves the stored location alone.",
    "Update quantity needs Component Name, Quantity, Direction, and Reason. Stock Bucket is Usable or Damaged. A blank bucket changes usable.",
    "Two quantity rows in this file are one post. If either row fails, nothing is written.",
    "Dispose decreases damaged only. Mark damaged decreases usable and increases damaged by the same quantity. Both need a reason.",
    "Deactivate keeps the row. On hand does not change.",
    "One bad row writes nothing. Uploading the same file again does not post it twice.",
    "Do not add a column."
  ]);
  await writeTemplate("materials-stock-template.xlsx", "Materials", [
    { header: "Action", list: ["Create", "Edit record", "Deactivate", "Post stock"] },
    { header: "Material ID", text: true },
    { header: "Material Name" },
    { header: "Unit of Measurement", list: UOMS },
    { header: "Minimum" },
    { header: "Location", list: PLACES },
    { header: "Opening usable" },
    { header: "Transaction Type", list: MATERIAL_TYPES },
    { header: "Quantity" },
    { header: "Stock Bucket", list: ["Usable", "Damaged"] },
    { header: "Direction", list: ["Increase", "Decrease"] },
    { header: "Received from / Released to" },
    { header: "Reason" },
    { header: "From storage", list: ["Yes", "No"] },
    { header: "Allow similar name", list: ["Yes", "No"] },
    { header: "Remarks" }
  ], [
    "One row is one material change or one stock line. Leave unused rows blank.",
    "Create needs Material Name and Unit of Measurement. Leave Material ID blank. The sheet assigns MAT-0001.",
    "Opening usable is optional. It posts one opening balance and becomes Beginning Stock.",
    "Edit record and Deactivate need the Material ID. The id does not change. The unit cannot change after the first stock line.",
    "Deactivate keeps the row. A new stock line is then refused.",
    "Post stock needs Material ID, Transaction Type, and Quantity. Use the eight types in the dropdown.",
    "Stock adjustments need a Reason and a Direction. Opening balances and adjustments need a Stock Bucket.",
    "From storage Yes applies only to Recording newly damaged stock. It also subtracts usable stock.",
    "Location is a DHPC storage place, not a school or a partner.",
    "One bad row writes nothing. Uploading the same file again does not post it twice.",
    "Do not add a column."
  ]);
}

main().catch(function (err) {
  console.error(err);
  process.exit(1);
});
