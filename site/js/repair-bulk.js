/* Checking-file template and parser for Leanbot repair uploads.
   The download is an Excel workbook in the shape of
   docs/Leanbot_Checking/ICA LEANBOT SY 26-27.xlsx: one header row, one
   table, and dropdowns. It does not copy serials from that workbook.
   Part columns are the locked component list. Version is V1, V2, or V3
   from the cell. It is not inferred. */
(function (root) {
  var PARTS = [
    "Arduino Nano",
    "Left Servo",
    "Right Servo",
    "RGB LEDs",
    "Ultrasonic Sensor HC-SR04",
    "Stepper Motor Left",
    "Stepper Motor Right",
    "IR Sensors (8x) ITR20001/T",
    "Bluetooth Module HC-05",
    "Color & Gesture Sensor APDS-9960",
    "Sound Sensor MAX4466",
    "Gyro Sensor MPU6050",
    "WiFi Module ESP-01S",
    "Soil Moisture Sensor HW-390",
    "Temperature & Humidity Sensor BME/BMP280 (0x76, A4/A5)",
    "Pulse Oximeter MAX30102",
    "OLED Display SSD1306 128\u00d764 I2C",
    "Motion Detector HC-SR501",
    "IOT Extension",
    "Type C Converter",
    "Download Cable",
    "Red Remover",
    "Power Bank",
    "Main Board",
    "Power Meter",
    "Lithium Battery 3.2V",
    "Power Button"
  ];

  var OUTCOMES = [
    "Repaired (Functional)",
    "Failed visit (stays Under Repair / Defective)",
    "Repair will not be attempted again (Sold only)",
    "Take defective serial out (Leased only)",
    "Inspected"
  ];

  var COLUMNS = ["No.", "Leanbot Serial No.", "Version", "Inspection Date", "Outcome *", "Visit Location *", "Inspection by: [Name]"].concat(PARTS, ["Action Required (Auto)", "Remarks"]);

  var PART_CHOICES = ["Working", "Present", "Missing", "Not Present", "Defective", "Not Working", "Fixed", "Replaced", "Added", "N/A"];

  var IDENTITY = {
    "no.": "no",
    "leanbot serial no.": "serial",
    "version": "version",
    "inspection by: [name]": "inspector",
    "inspection date": "inspectionDate",
    "outcome *": "outcome",
    "outcome": "outcome",
    "visit location *": "visit",
    "visit location": "visit",
    "action required (auto)": "action",
    "remarks": "remarks"
  };

  var OUTCOME_CODES = {
    "repaired (functional)": "succeeded",
    "failed visit (stays under repair / defective)": "failed",
    "repair will not be attempted again (sold only)": "stopTrying",
    "take defective serial out (leased only)": "leasedTakeOut",
    "inspected": "inspected",
    "succeeded": "succeeded",
    "failed": "failed",
    "stoptrying": "stopTrying",
    "leasedtakeout": "leasedTakeOut"
  };

  var WORDS = {
    "Working": { presence: "Present", functionality: "Working", action: "None" },
    "Present": { presence: "Present", functionality: "Not Tested", action: "None" },
    "Missing": { presence: "Missing", functionality: "N/A", action: "None" },
    "Not Present": { presence: "Missing", functionality: "N/A", action: "None" },
    "Defective": { presence: "Present", functionality: "Defective", action: "None" },
    "Not Working": { presence: "Present", functionality: "Defective", action: "None" },
    "Fixed": { presence: "Present", functionality: "Working", action: "Fixed" },
    "Replaced": { presence: "Present", functionality: "Working", action: "Replaced" },
    "Added": { presence: "Present", functionality: "Working", action: "Added" },
    "N/A": { presence: "N/A", functionality: "N/A", action: "None" }
  };

  var UNMAPPED = ["Fixed/Replaced", "Fixed/Repair", "Fixed/Replace"];
  var VERSIONS = ["V1", "V2", "V3"];

  var ALIASES = {
    "sound sensor max4466 (a6)": "Sound Sensor MAX4466",
    "soil moisture sensor hw-390 (a0)": "Soil Moisture Sensor HW-390",
    "battery": "Lithium Battery 3.2V",
    "oled display ssd1306 128x64 i2c": "OLED Display SSD1306 128\u00d764 I2C"
  };

  function headerKey(value) {
    return String(value || "").replace(/\u00d7/g, "x").replace(/\s+/g, " ").trim().toLowerCase();
  }

  function csvEscape(value) {
    var text = String(value == null ? "" : value);
    if (/[",\n\r]/.test(text)) return '"' + text.replace(/"/g, '""') + '"';
    return text;
  }

  function parseCsv(text) {
    var rows = [];
    var row = [];
    var cell = "";
    var quoted = false;
    var source = String(text || "").replace(/^\uFEFF/, "");
    var i;
    for (i = 0; i < source.length; i++) {
      var ch = source.charAt(i);
      if (quoted) {
        if (ch === '"') {
          if (source.charAt(i + 1) === '"') {
            cell += '"';
            i += 1;
          } else {
            quoted = false;
          }
        } else {
          cell += ch;
        }
      } else if (ch === '"') {
        quoted = true;
      } else if (ch === ",") {
        row.push(cell);
        cell = "";
      } else if (ch === "\n") {
        row.push(cell);
        rows.push(row);
        row = [];
        cell = "";
      } else if (ch !== "\r") {
        cell += ch;
      }
    }
    if (cell.length || row.length) {
      row.push(cell);
      rows.push(row);
    }
    return rows.filter(function (item) {
      return item.some(function (value) { return String(value || "").trim() !== ""; });
    });
  }

  function templateCsv() {
    return COLUMNS.map(csvEscape).join(",") + "\n";
  }

  function inspectionDateOf(value) {
    var text = String(value || "").trim();
    if (!text) return { ok: true, iso: "" };
    var serial = Number(text);
    if (/^\d+(\.\d+)?$/.test(text) && serial > 20000 && serial < 80000) {
      var utc = new Date(Date.UTC(1899, 11, 30) + Math.round(serial) * 86400000);
      var year = utc.getUTCFullYear();
      var month = utc.getUTCMonth() + 1;
      var day = utc.getUTCDate();
      text = year + "-" + (month < 10 ? "0" : "") + month + "-" + (day < 10 ? "0" : "") + day;
    }
    var iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
    var slash = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(text);
    var y;
    var m;
    var d;
    if (iso) {
      y = Number(iso[1]);
      m = Number(iso[2]);
      d = Number(iso[3]);
    } else if (slash) {
      d = Number(slash[1]);
      m = Number(slash[2]);
      y = Number(slash[3]);
    } else return { ok: false };
    var date = new Date(Date.UTC(y, m - 1, d));
    if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return { ok: false };
    var monthText = (m < 10 ? "0" : "") + m;
    var dayText = (d < 10 ? "0" : "") + d;
    return { ok: true, iso: y + "-" + monthText + "-" + dayText };
  }

  function outcomeStatus(outcome) {
    if (outcome === "succeeded") return "Fixed";
    if (outcome === "stopTrying") return "Unrepairable";
    if (outcome === "leasedTakeOut") return "Taken out";
    if (outcome === "inspected") return "";
    return "In progress";
  }

  function summaryOf(cells, actionRequired, remarks) {
    var parts = cells.map(function (cell) { return cell.component + ": " + cell.word; });
    var text = parts.join("; ");
    var action = String(actionRequired || "").trim();
    var note = String(remarks || "").trim();
    if (action) text = text ? text + ". Action required: " + action : "Action required: " + action;
    if (note) text = text ? text + ". Remarks: " + note : "Remarks: " + note;
    return text;
  }

  function parseRepairCheckingCsv(text) {
    return parseRepairTable(parseCsv(text));
  }

  function parseRepairTable(table) {
    if (!table || !table.length) {
      return { ok: false, errors: ["The file has no header row."] };
    }
    var header = table[0].map(headerKey);
    var index = {};
    var parts = [];
    var unknown = [];
    header.forEach(function (key, column) {
      if (!key) return;
      if (IDENTITY[key]) {
        index[IDENTITY[key]] = column;
        return;
      }
      var canonical = ALIASES[key] || COLUMNS.filter(function (name) { return headerKey(name) === key; })[0];
      if (!canonical) {
        unknown.push(table[0][column]);
        return;
      }
      parts.push({ name: canonical, column: column });
    });
    if (unknown.length) {
      return { ok: false, errors: ["Column not on the checking template: " + unknown.join(", ") + "."] };
    }
    var required = ["serial", "version", "outcome", "visit"];
    var missing = required.filter(function (key) { return index[key] === undefined; });
    if (missing.length) {
      return { ok: false, errors: ["The template is missing Leanbot Serial No., Version, Outcome, or Visit Location."] };
    }
    var updates = [];
    var errors = [];
    var seen = {};
    table.slice(1).forEach(function (cells, offset) {
      var sourceRow = offset + 2;
      function at(key) {
        if (index[key] === undefined) return "";
        return String(cells[index[key]] == null ? "" : cells[index[key]]).trim();
      }
      var serial = at("serial");
      var version = at("version");
      var inspector = at("inspector");
      var outcomeLabel = at("outcome");
      var visitLocation = at("visit");
      var actionRequired = at("action");
      var remarks = at("remarks");
      var inspectionRaw = at("inspectionDate");
      var inspectionDate = inspectionDateOf(inspectionRaw);
      var filledParts = [];
      parts.forEach(function (part) {
        var word = String(cells[part.column] == null ? "" : cells[part.column]).trim();
        if (word) filledParts.push({ component: part.name, word: word });
      });
      if (!serial && !version && !inspector && !outcomeLabel && !visitLocation && !actionRequired && !remarks && !inspectionRaw && !filledParts.length) return;
      if (!serial) {
        errors.push("Row " + sourceRow + ": Leanbot Serial No. is required.");
        return;
      }
      if (seen[serial]) {
        errors.push("Row " + sourceRow + ": " + serial + " is repeated in this file. Nothing was written.");
        return;
      }
      seen[serial] = true;
      if (VERSIONS.indexOf(version) === -1) {
        errors.push("Row " + sourceRow + ": Version must be V1, V2, or V3. It is not detected from the serial or the kit.");
        return;
      }
      var outcome = OUTCOME_CODES[headerKey(outcomeLabel)];
      if (!outcome) {
        errors.push("Row " + sourceRow + ": Outcome must be one of the dropdown values.");
        return;
      }
      if (!visitLocation) {
        errors.push("Row " + sourceRow + ": Visit Location is required.");
        return;
      }
      if (!inspectionDate.ok) {
        errors.push("Row " + sourceRow + ": Inspection Date must be dd/mm/yyyy.");
        return;
      }
      var mapped = [];
      var rowFailed = false;
      filledParts.forEach(function (part) {
        if (UNMAPPED.indexOf(part.word) !== -1) {
          errors.push("Row " + sourceRow + ": " + part.component + " says " + part.word + ", which does not choose Fixed or Replaced and does not change stock. The file was not posted.");
          rowFailed = true;
          return;
        }
        var word = WORDS[part.word];
        if (!word) {
          errors.push("Row " + sourceRow + ': "' + part.word + '" on ' + part.component + " is not a section 5.2 value.");
          rowFailed = true;
          return;
        }
        mapped.push({
          component: part.component,
          word: part.word,
          presence: word.presence,
          functionality: word.functionality,
          action: word.action
        });
      });
      if (rowFailed) return;
      var summary = summaryOf(mapped, actionRequired, remarks);
      if (!summary) {
        errors.push("Row " + sourceRow + ": the row has no part result and no remark, so there is nothing to update.");
        return;
      }
      updates.push({
        serialNumber: serial,
        version: version,
        inspector: inspector,
        outcome: outcome,
        visitLocation: visitLocation,
        inspectionDate: inspectionDate.iso,
        remarks: remarks,
        actionRequired: actionRequired,
        sourceRow: sourceRow,
        cells: mapped,
        summary: summary,
        status: outcomeStatus(outcome)
      });
    });
    if (errors.length) return { ok: false, errors: errors };
    if (!updates.length) return { ok: false, errors: ["The file has no Leanbot rows to update."] };
    return { ok: true, updates: updates };
  }

  function utf8Bytes(text) {
    var value = String(text);
    if (typeof TextEncoder !== "undefined") return new TextEncoder().encode(value);
    var encoded = unescape(encodeURIComponent(value));
    var bytes = new Uint8Array(encoded.length);
    for (var i = 0; i < encoded.length; i++) bytes[i] = encoded.charCodeAt(i);
    return bytes;
  }

  function xmlEscape(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function columnLetter(index) {
    var name = "";
    var n = index;
    while (n > 0) {
      var rem = (n - 1) % 26;
      name = String.fromCharCode(65 + rem) + name;
      n = Math.floor((n - 1) / 26);
    }
    return name;
  }

  function crc32(bytes) {
    if (!crc32.table) {
      var table = new Uint32Array(256);
      var n;
      for (n = 0; n < 256; n++) {
        var c = n;
        var k;
        for (k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
        table[n] = c >>> 0;
      }
      crc32.table = table;
    }
    var crc = 0xffffffff;
    var i;
    for (i = 0; i < bytes.length; i++) crc = crc32.table[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
    return (crc ^ 0xffffffff) >>> 0;
  }

  function concatBytes(parts) {
    var total = 0;
    var i;
    for (i = 0; i < parts.length; i++) total += parts[i].length;
    var out = new Uint8Array(total);
    var pos = 0;
    for (i = 0; i < parts.length; i++) {
      out.set(parts[i], pos);
      pos += parts[i].length;
    }
    return out;
  }

  function le(bytes, size) {
    var out = new Uint8Array(size);
    var i;
    for (i = 0; i < size; i++) out[i] = (bytes >>> (8 * i)) & 255;
    return out;
  }

  function zipStore(files) {
    var locals = [];
    var central = [];
    var offset = 0;
    files.forEach(function (file) {
      var name = utf8Bytes(file.name);
      var data = file.data;
      var crc = crc32(data);
      var local = concatBytes([
        le(0x04034b50, 4), le(20, 2), le(0, 2), le(0, 2), le(0, 2), le(0, 2),
        le(crc, 4), le(data.length, 4), le(data.length, 4), le(name.length, 2), le(0, 2),
        name, data
      ]);
      locals.push(local);
      central.push(concatBytes([
        le(0x02014b50, 4), le(20, 2), le(20, 2), le(0, 2), le(0, 2), le(0, 2), le(0, 2),
        le(crc, 4), le(data.length, 4), le(data.length, 4), le(name.length, 2), le(0, 2), le(0, 2),
        le(0, 2), le(0, 2), le(0, 4), le(offset, 4),
        name
      ]));
      offset += local.length;
    });
    var centralBytes = concatBytes(central);
    var end = concatBytes([
      le(0x06054b50, 4), le(0, 2), le(0, 2), le(files.length, 2), le(files.length, 2),
      le(centralBytes.length, 4), le(offset, 4), le(0, 2)
    ]);
    return concatBytes(locals.concat([centralBytes, end]));
  }

  function inlineCell(ref, text, style) {
    return '<c r="' + ref + '"' + (style ? ' s="' + style + '"' : "") + ' t="inlineStr"><is><t xml:space="preserve">' + xmlEscape(text) + "</t></is></c>";
  }

  function checkingSheetXml() {
    var rows = COLUMNS.length;
    var entryRows = 40;
    var lastCol = columnLetter(rows);
    var lastRef = lastCol + String(entryRows + 1);
    var header = "<row r=\"1\">";
    var r;
    for (r = 0; r < COLUMNS.length; r++) header += inlineCell(columnLetter(r + 1) + "1", COLUMNS[r], "1");
    header += "</row>";
    var dateCol = columnLetter(COLUMNS.indexOf("Inspection Date") + 1);
    var blanks = "";
    var line;
    for (line = 2; line <= entryRows + 1; line++) {
      blanks += '<row r="' + line + '">' + inlineCell("B" + line, "", "2") + inlineCell(dateCol + line, "", "2") + "</row>";
    }
    var versionCol = columnLetter(COLUMNS.indexOf("Version") + 1);
    var outcomeCol = columnLetter(COLUMNS.indexOf("Outcome *") + 1);
    var partStart = columnLetter(COLUMNS.indexOf(PARTS[0]) + 1);
    var partEnd = columnLetter(COLUMNS.indexOf(PARTS[PARTS.length - 1]) + 1);
    var choices = PART_CHOICES.join(",");
    var outcomeChoices = OUTCOMES.join(",");
    return '' +
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
      '<sheetViews><sheetView tabSelected="1" workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' +
      "<sheetData>" + header + blanks + "</sheetData>" +
      '<dataValidations count="3">' +
      '<dataValidation type="list" allowBlank="1" showDropDown="0" showErrorMessage="1" errorTitle="Version" error="Enter V1, V2, or V3." sqref="' + versionCol + "2:" + versionCol + (entryRows + 1) + '"><formula1>"V1,V2,V3"</formula1></dataValidation>' +
      '<dataValidation type="list" allowBlank="1" showDropDown="0" showErrorMessage="1" errorTitle="Outcome" error="Choose a value from the list." sqref="' + outcomeCol + "2:" + outcomeCol + (entryRows + 1) + '"><formula1>"' + xmlEscape(outcomeChoices) + '"</formula1></dataValidation>' +
      '<dataValidation type="list" allowBlank="1" showDropDown="0" showErrorMessage="1" errorTitle="Part result" error="Choose a value from the list." sqref="' + partStart + "2:" + partEnd + (entryRows + 1) + '"><formula1>"' + xmlEscape(choices) + '"</formula1></dataValidation>' +
      "</dataValidations>" +
      '<tableParts count="1"><tablePart r:id="rId1"/></tableParts>' +
      "</worksheet>";
  }

  function tableXml() {
    var entryRows = 40;
    var lastCol = columnLetter(COLUMNS.length);
    var ref = "A1:" + lastCol + (entryRows + 1);
    var columns = COLUMNS.map(function (name, index) {
      return '<tableColumn id="' + (index + 1) + '" name="' + xmlEscape(name) + '"/>';
    }).join("");
    return '' +
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<table xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" id="1" name="Checking" displayName="Checking" ref="' + ref + '" totalsRowCount="0" headerRowCount="1">' +
      "<autoFilter ref=\"" + ref + "\"/>" +
      "<tableColumns count=\"" + COLUMNS.length + "\">" + columns + "</tableColumns>" +
      '<tableStyleInfo name="TableStyleMedium2" showFirstColumn="0" showLastColumn="0" showRowStripes="1" showColumnStripes="0"/>' +
      "</table>";
  }

  function notesSheetXml() {
    var lines = [
      "One row is one Leanbot. Leave unused rows blank.",
      "Version must be V1, V2, or V3. It is not detected from the serial or the kit.",
      "Inspection Date is optional. Type dd/mm/yyyy. A blank date uses the day the file is posted.",
      "Outcome and Visit Location are required. Use the dropdowns.",
      "Inspected records the check only. Location, Sold or Leased, and Repair Status stay as they are.",
      "Part cells use the dropdown. Fixed and Replaced are separate choices.",
      "Fixed/Replaced does not choose Fixed or Replaced, so that word is not in the list.",
      "These part columns are components. They have no unit of measurement.",
      "Do not add a column. An unknown column holds the file."
    ];
    var body = lines.map(function (line, index) {
      return "<row r=\"" + (index + 1) + "\">" + inlineCell("A" + (index + 1), line, "") + "</row>";
    }).join("");
    return '' +
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>' + body + "</sheetData></worksheet>";
  }

  function templateXlsx() {
    function xml(text) { return utf8Bytes(text); }
    var files = [
      { name: "[Content_Types].xml", data: xml('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/xl/tables/table1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.table+xml"/></Types>') },
      { name: "_rels/.rels", data: xml('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>') },
      { name: "xl/workbook.xml", data: xml('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Checking" sheetId="1" r:id="rId1"/><sheet name="How to fill" sheetId="2" r:id="rId2"/></sheets></workbook>') },
      { name: "xl/_rels/workbook.xml.rels", data: xml('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>') },
      { name: "xl/worksheets/_rels/sheet1.xml.rels", data: xml('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/table" Target="../tables/table1.xml"/></Relationships>') },
      { name: "xl/styles.xml", data: xml('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="@"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1D4ED8"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs></styleSheet>') },
      { name: "xl/tables/table1.xml", data: xml(tableXml()) },
      { name: "xl/worksheets/sheet1.xml", data: xml(checkingSheetXml()) },
      { name: "xl/worksheets/sheet2.xml", data: xml(notesSheetXml()) }
    ];
    return zipStore(files);
  }

  function bytesOf(input) {
    if (input instanceof Uint8Array) return input;
    if (typeof ArrayBuffer !== "undefined" && input instanceof ArrayBuffer) return new Uint8Array(input);
    return null;
  }

  function u16(bytes, pos) {
    return bytes[pos] | (bytes[pos + 1] << 8);
  }

  function u32(bytes, pos) {
    return (bytes[pos] | (bytes[pos + 1] << 8) | (bytes[pos + 2] << 16) | (bytes[pos + 3] << 24)) >>> 0;
  }

  function zipName(bytes, start, length) {
    var name = "";
    var i;
    for (i = 0; i < length; i++) name += String.fromCharCode(bytes[start + i]);
    return name;
  }

  function findZipEntries(bytes) {
    var eocd = -1;
    var i;
    for (i = bytes.length - 22; i >= 0 && bytes.length - i < 65557; i--) {
      if (bytes[i] === 0x50 && bytes[i + 1] === 0x4b && bytes[i + 2] === 0x05 && bytes[i + 3] === 0x06) {
        eocd = i;
        break;
      }
    }
    if (eocd < 0) return [];
    var count = u16(bytes, eocd + 10);
    var pos = u32(bytes, eocd + 16);
    var entries = [];
    var n;
    for (n = 0; n < count && pos + 46 <= bytes.length; n++) {
      if (u32(bytes, pos) !== 0x02014b50) break;
      var method = u16(bytes, pos + 10);
      var compSize = u32(bytes, pos + 20);
      var nameLen = u16(bytes, pos + 28);
      var extraLen = u16(bytes, pos + 30);
      var commentLen = u16(bytes, pos + 32);
      var localOffset = u32(bytes, pos + 42);
      var name = zipName(bytes, pos + 46, nameLen);
      var localNameLen = u16(bytes, localOffset + 26);
      var localExtraLen = u16(bytes, localOffset + 28);
      entries.push({
        name: name,
        method: method,
        start: localOffset + 30 + localNameLen + localExtraLen,
        length: compSize
      });
      pos += 46 + nameLen + extraLen + commentLen;
    }
    return entries;
  }

  function concatChunks(chunks) {
    var total = 0;
    var i;
    for (i = 0; i < chunks.length; i++) total += chunks[i].length;
    var out = new Uint8Array(total);
    var pos = 0;
    for (i = 0; i < chunks.length; i++) {
      out.set(chunks[i], pos);
      pos += chunks[i].length;
    }
    return out;
  }

  function inflateRaw(payload) {
    var nodeZlib = typeof module !== "undefined" && module.exports && typeof require === "function" && typeof Buffer !== "undefined";
    if (nodeZlib) {
      try {
        return Promise.resolve(require("zlib").inflateRawSync(Buffer.from(payload)));
      } catch (err) { /* missing zlib */ }
    }
    if (typeof DecompressionStream === "function") {
      var stream = new Blob([payload]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
      var reader = stream.getReader();
      var chunks = [];
      function readAll() {
        return reader.read().then(function (step) {
          if (step.done) return concatChunks(chunks);
          chunks.push(step.value);
          return readAll();
        });
      }
      return readAll();
    }
    return Promise.reject(new Error("The Excel file could not be read."));
  }

  function entryBytes(bytes, entry) {
    var slice = bytes.subarray(entry.start, entry.start + entry.length);
    if (entry.method === 0) return Promise.resolve(slice);
    if (entry.method === 8) return inflateRaw(slice);
    return Promise.reject(new Error("The Excel file uses a compression this page cannot read."));
  }

  function textOf(bytes) {
    if (typeof TextDecoder !== "undefined") return new TextDecoder("utf-8").decode(bytes);
    var binary = "";
    var i;
    for (i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
    try { return decodeURIComponent(escape(binary)); } catch (err) { return binary; }
  }

  function unescapeXml(value) {
    return String(value || "")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&apos;/g, "'")
      .replace(/&amp;/g, "&");
  }

  function sharedStrings(xml) {
    var items = [];
    var pattern = /<si\b[^>]*>([\s\S]*?)<\/si>/g;
    var match;
    while ((match = pattern.exec(xml))) {
      var texts = [];
      var textPattern = /<t\b[^>]*>([\s\S]*?)<\/t>/g;
      var textMatch;
      while ((textMatch = textPattern.exec(match[1]))) texts.push(unescapeXml(textMatch[1]));
      items.push(texts.join(""));
    }
    return items;
  }

  function parseRepairCheckingXlsx(bytes) {
    var entries = findZipEntries(bytes);
    var sheet = null;
    var shared = null;
    var i;
    for (i = 0; i < entries.length; i++) {
      if (/xl\/worksheets\/sheet1\.xml$/.test(entries[i].name)) sheet = entries[i];
      if (/xl\/sharedStrings\.xml$/.test(entries[i].name)) shared = entries[i];
    }
    if (!sheet) return Promise.resolve({ ok: false, errors: ["The workbook has no Checking sheet."] });
    var sharedPromise = shared
      ? entryBytes(bytes, shared).then(function (xmlBytes) { return sharedStrings(textOf(xmlBytes)); })
      : Promise.resolve([]);
    return sharedPromise.then(function (strings) {
      return entryBytes(bytes, sheet).then(function (xmlBytes) {
        return parseRepairTable(sheetTableNode(textOf(xmlBytes), strings));
      });
    }).catch(function (err) {
      return { ok: false, errors: [String(err && err.message ? err.message : err)] };
    });
  }

  function sheetTableNode(xml, strings) {
    var rows = [];
    var rowPattern = /<row\b[^>]*r="(\d+)"[^>]*>([\s\S]*?)<\/row>/g;
    var rowMatch;
    var maxCol = 0;
    var grid = {};
    while ((rowMatch = rowPattern.exec(xml))) {
      var rowNumber = Number(rowMatch[1]);
      var body = rowMatch[2];
      var cellPattern = /<c\b([^>]*)(?:\/>|>([\s\S]*?)<\/c>)/g;
      var cellMatch;
      grid[rowNumber] = {};
      while ((cellMatch = cellPattern.exec(body))) {
        var attrs = cellMatch[1];
        var inner = cellMatch[2] || "";
        var ref = /r="([A-Z]+)(\d+)"/.exec(attrs);
        if (!ref) continue;
        var col = 0;
        var letters = ref[1];
        var c;
        for (c = 0; c < letters.length; c++) col = col * 26 + (letters.charCodeAt(c) - 64);
        var type = (/t="([^"]*)"/.exec(attrs) || [])[1] || "";
        var text = "";
        var inline = /<t\b[^>]*>([\s\S]*?)<\/t>/.exec(inner);
        var raw = /<v>([\s\S]*?)<\/v>/.exec(inner);
        if (inline) text = unescapeXml(inline[1]);
        else if (raw) {
          text = unescapeXml(raw[1]);
          if (type === "s") text = (strings && strings[Number(text)]) || "";
        }
        grid[rowNumber][col] = text;
        if (col > maxCol) maxCol = col;
      }
      rows.push(rowNumber);
    }
    var table = [];
    rows.forEach(function (rowNumber) {
      var line = [];
      var filled = false;
      var colIndex;
      for (colIndex = 1; colIndex <= maxCol; colIndex++) {
        var cell = grid[rowNumber][colIndex] == null ? "" : String(grid[rowNumber][colIndex]);
        if (cell.trim()) filled = true;
        line.push(cell);
      }
      if (filled) table.push(line);
    });
    return table;
  }

  function parseRepairCheckingFile(input) {
    var bytes = bytesOf(input);
    if (bytes && bytes.length >= 2 && bytes[0] === 0x50 && bytes[1] === 0x4b) return parseRepairCheckingXlsx(bytes);
    var text = typeof input === "string" ? input : (bytes ? textOf(bytes) : "");
    return Promise.resolve(parseRepairCheckingCsv(text));
  }

  function canonicalPart(name) {
    var key = headerKey(name);
    if (ALIASES[key]) return ALIASES[key];
    var found = "";
    PARTS.forEach(function (part) {
      if (headerKey(part) === key) found = part;
    });
    return found;
  }

  function checklistLine(parts) {
    var missing = [];
    var defective = [];
    var present = 0;
    (parts || []).forEach(function (part) {
      var name = String(part.component || "").trim();
      var word = String(part.word || "").trim();
      if (!name || !word) return;
      if (word === "Missing" || word === "Not Present") missing.push(name);
      else if (word === "Defective" || word === "Not Working") defective.push(name);
      else if (word !== "N/A") present += 1;
    });
    var bits = [];
    if (missing.length) bits.push("Missing: " + missing.join(", "));
    if (defective.length) bits.push("Defective: " + defective.join(", "));
    if (present) bits.push(present + " present");
    return bits.join(" · ");
  }

  function stripCheckingDate(line) {
    return String(line || "").replace(/^\d{1,2}\/\d{1,2}\/\d{4}:\s*/, "").trim();
  }

  function parseChecklistLine(line) {
    var body = stripCheckingDate(line);
    if (!body) return { parts: [], note: "", action: "", checklist: false };
    var action = "";
    var note = "";
    var actionMark = ". Action required:";
    var remarkMark = ". Remarks:";
    var actionAt = body.indexOf(actionMark);
    if (actionAt !== -1) {
      action = body.slice(actionAt + actionMark.length).trim();
      body = body.slice(0, actionAt).trim();
      var remarkInAction = action.indexOf(remarkMark);
      if (remarkInAction !== -1) {
        note = action.slice(remarkInAction + remarkMark.length).trim();
        action = action.slice(0, remarkInAction).trim();
      }
    } else {
      var remarkAt = body.indexOf(remarkMark);
      if (remarkAt !== -1) {
        note = body.slice(remarkAt + remarkMark.length).trim();
        body = body.slice(0, remarkAt).trim();
      }
    }
    var parts = [];
    body.split(";").forEach(function (piece) {
      var trimmed = piece.trim();
      var at = trimmed.lastIndexOf(": ");
      if (at < 1) return;
      var name = canonicalPart(trimmed.slice(0, at));
      var word = trimmed.slice(at + 2).trim();
      if (!name || !WORDS[word]) return;
      parts.push({ component: name, word: word });
    });
    return { parts: parts, note: note, action: action, checklist: parts.length > 0 };
  }

  function parseChecklistRemark(text) {
    var parts = [];
    var notes = [];
    var checklist = false;
    String(text || "").split(/\n/).forEach(function (raw) {
      var line = String(raw || "").trim();
      if (!line) return;
      var parsed = parseChecklistLine(line);
      if (parsed.checklist) {
        checklist = true;
        parts = parts.concat(parsed.parts);
        if (parsed.note) notes.push(parsed.note);
        if (parsed.action) notes.push("Action required: " + parsed.action);
      } else {
        notes.push(stripCheckingDate(line));
      }
    });
    return { parts: parts, note: notes.filter(Boolean).join("\n"), checklist: checklist };
  }

  function checklistView(parts, humanNote) {
    var line = checklistLine(parts);
    var note = String(humanNote || "").trim();
    var issue = line || note || "";
    var secondary = note && note !== issue ? note : "";
    var timelineNote = note || line || "";
    var partsLine = line && line !== timelineNote ? line : "";
    return {
      issue: issue,
      note: secondary,
      timelineNote: timelineNote,
      partsLine: partsLine,
      parts: parts || []
    };
  }

  function shapeCheckingDisplay(raw, parts) {
    var stored = parts || [];
    var parsed = parseChecklistRemark(raw);
    var human = parsed.checklist ? parsed.note : (parsed.note || String(raw || "").trim());
    var used = stored.length ? stored : (parsed.checklist ? parsed.parts : []);
    return checklistView(used, human);
  }

  var ADVANCED_EXCLUDED = [
    "WiFi Module ESP-01S",
    "Soil Moisture Sensor HW-390",
    "Temperature & Humidity Sensor BME/BMP280 (0x76, A4/A5)",
    "Pulse Oximeter MAX30102",
    "OLED Display SSD1306 128\u00d764 I2C",
    "Motion Detector HC-SR501",
    "IOT Extension"
  ];
  var STANDARD_EXCLUDED = ADVANCED_EXCLUDED.concat([
    "Color & Gesture Sensor APDS-9960",
    "Sound Sensor MAX4466",
    "Gyro Sensor MPU6050"
  ]);
  function partsExcept(excluded) {
    var skip = {};
    excluded.forEach(function (name) { skip[name] = true; });
    return PARTS.filter(function (name) { return !skip[name]; });
  }
  var KIT_PARTS = {
    "IoT kit": PARTS.slice(),
    "Advanced kit": partsExcept(ADVANCED_EXCLUDED),
    "Standard Kit": partsExcept(STANDARD_EXCLUDED)
  };

  var api = {
    columns: COLUMNS,
    parts: PARTS,
    kitParts: KIT_PARTS,
    versions: VERSIONS,
    outcomes: OUTCOMES,
    partChoices: PART_CHOICES,
    templateCsv: templateCsv,
    templateXlsx: templateXlsx,
    parseRepairCheckingCsv: parseRepairCheckingCsv,
    parseRepairCheckingFile: parseRepairCheckingFile,
    parseChecklistRemark: parseChecklistRemark,
    checklistView: checklistView,
    shapeCheckingDisplay: shapeCheckingDisplay
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.DHPC_REPAIR_BULK = api;
})(typeof window !== "undefined" ? window : global);
