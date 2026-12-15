/* Excel templates for Register and Movement.
   One header row, dropdowns from a hidden Lists sheet, and text cells
   so a serial is not turned into a number. Dates stay text: yyyy-mm-dd. */
(function (root) {
  var ENTRY_ROWS = 40;

  function utf8Bytes(text) {
    var value = String(text);
    if (typeof TextEncoder !== "undefined") return new TextEncoder().encode(value);
    var encoded = unescape(encodeURIComponent(value));
    var bytes = new Uint8Array(encoded.length);
    var i;
    for (i = 0; i < encoded.length; i++) bytes[i] = encoded.charCodeAt(i);
    return bytes;
  }

  function xmlEscape(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function unescapeXml(value) {
    return String(value || "")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&amp;/g, "&");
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

  function columnWidths(columns) {
    var cols = "<cols>";
    var c;
    for (c = 0; c < columns.length; c++) {
      var width = String(columns[c].header || "").length + 2;
      if (width < 14) width = 14;
      if (width > 36) width = 36;
      cols += '<col min="' + (c + 1) + '" max="' + (c + 1) + '" width="' + width + '" customWidth="1"/>';
    }
    return cols + "</cols>";
  }

  function dataSheetXml(columns, rows, entryRows) {
    var lastCol = columnLetter(columns.length);
    var header = '<row r="1">';
    var c;
    for (c = 0; c < columns.length; c++) header += inlineCell(columnLetter(c + 1) + "1", columns[c].header, "1");
    header += "</row>";
    var body = "";
    var line;
    for (line = 0; line < entryRows; line++) {
      var rowNumber = line + 2;
      var cells = '<row r="' + rowNumber + '">';
      var any = false;
      for (c = 0; c < columns.length; c++) {
        var value = rows[line] && rows[line][c] != null ? String(rows[line][c]) : "";
        var textSerial = columns[c].header === "Serial Number";
        if (value || textSerial) {
          cells += inlineCell(columnLetter(c + 1) + rowNumber, value, "2");
          any = true;
        }
      }
      cells += "</row>";
      if (any) body += cells;
    }
    var validations = "";
    var count = 0;
    var listColumn = 0;
    for (c = 0; c < columns.length; c++) {
      if (!columns[c].list || !columns[c].list.length) continue;
      listColumn += 1;
      count += 1;
      var letter = columnLetter(listColumn);
      validations += '<dataValidation type="list" allowBlank="1" showDropDown="0" showErrorMessage="1" errorTitle="Choose from the list" error="Pick a value from the dropdown." sqref="' + columnLetter(c + 1) + "2:" + columnLetter(c + 1) + (entryRows + 1) + '"><formula1>Lists!$' + letter + "$1:$" + letter + "$" + columns[c].list.length + "</formula1></dataValidation>";
    }
    return '' +
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      "<dimension ref=\"A1:" + lastCol + (entryRows + 1) + "\"/>" +
      '<sheetViews><sheetView tabSelected="1" workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' +
      columnWidths(columns) +
      "<sheetData>" + header + body + "</sheetData>" +
      (count ? '<dataValidations count="' + count + '">' + validations + "</dataValidations>" : "") +
      "</worksheet>";
  }

  function listsSheetXml(columns) {
    var lists = columns.filter(function (column) { return column.list && column.list.length; });
    var max = 0;
    var i;
    for (i = 0; i < lists.length; i++) if (lists[i].list.length > max) max = lists[i].list.length;
    var body = "";
    var line;
    for (line = 1; line <= max; line++) {
      var cells = '<row r="' + line + '">';
      for (i = 0; i < lists.length; i++) {
        var value = lists[i].list[line - 1];
        if (value) cells += inlineCell(columnLetter(i + 1) + line, value, "2");
      }
      cells += "</row>";
      body += cells;
    }
    return '' +
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>' + body + "</sheetData></worksheet>";
  }

  function notesSheetXml(notes) {
    var body = (notes || []).map(function (line, index) {
      return '<row r="' + (index + 1) + '">' + inlineCell("A" + (index + 1), line, "") + "</row>";
    }).join("");
    return '' +
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>' + body + "</sheetData></worksheet>";
  }

  function workbook(spec) {
    var columns = spec.columns || [];
    var rows = spec.rows || [];
    var entryRows = Math.max(ENTRY_ROWS, rows.length);
    var sheetName = spec.sheetName || "Rows";
    function xml(text) { return utf8Bytes(text); }
    var files = [
      { name: "[Content_Types].xml", data: xml('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/worksheets/sheet3.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>') },
      { name: "_rels/.rels", data: xml('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>') },
      { name: "xl/workbook.xml", data: xml('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="' + xmlEscape(sheetName) + '" sheetId="1" r:id="rId1"/><sheet name="How to fill" sheetId="2" r:id="rId2"/><sheet name="Lists" sheetId="3" state="hidden" r:id="rId3"/></sheets></workbook>') },
      { name: "xl/_rels/workbook.xml.rels", data: xml('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet3.xml"/><Relationship Id="rId4" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>') },
      { name: "xl/styles.xml", data: xml('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="@"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1D4ED8"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs></styleSheet>') },
      { name: "xl/worksheets/sheet1.xml", data: xml(dataSheetXml(columns, rows, entryRows)) },
      { name: "xl/worksheets/sheet2.xml", data: xml(notesSheetXml(spec.notes || [])) },
      { name: "xl/worksheets/sheet3.xml", data: xml(listsSheetXml(columns)) }
    ];
    return zipStore(files);
  }

  function bytesOf(input) {
    if (input instanceof Uint8Array) return input;
    if (typeof ArrayBuffer !== "undefined" && input instanceof ArrayBuffer) return new Uint8Array(input);
    return null;
  }

  function textOf(bytes) {
    if (typeof TextDecoder !== "undefined") return new TextDecoder("utf-8").decode(bytes);
    var binary = "";
    var i;
    for (i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
    try { return decodeURIComponent(escape(binary)); } catch (err) { return binary; }
  }

  function u16(bytes, offset) {
    return bytes[offset] | (bytes[offset + 1] << 8);
  }

  function u32(bytes, offset) {
    return (bytes[offset] | (bytes[offset + 1] << 8) | (bytes[offset + 2] << 16) | (bytes[offset + 3] << 24)) >>> 0;
  }

  function zipName(bytes, start, length) {
    var name = "";
    var n;
    for (n = 0; n < length; n++) name += String.fromCharCode(bytes[start + n]);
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

  function columnIndex(letters) {
    var col = 0;
    var c;
    for (c = 0; c < letters.length; c++) col = col * 26 + (letters.charCodeAt(c) - 64);
    return col;
  }

  function sheetRows(xml, strings) {
    var grid = {};
    var maxRow = 0;
    var maxCol = 0;
    var rowPattern = /<row\b[^>]*r="(\d+)"[^>]*>([\s\S]*?)<\/row>/g;
    var rowMatch;
    while ((rowMatch = rowPattern.exec(xml))) {
      var rowNumber = Number(rowMatch[1]);
      var body = rowMatch[2];
      var cellPattern = /<c\b([^>]*)(?:\/>|>([\s\S]*?)<\/c>)/g;
      var cellMatch;
      grid[rowNumber] = grid[rowNumber] || {};
      while ((cellMatch = cellPattern.exec(body))) {
        var attrs = cellMatch[1];
        var inner = cellMatch[2] || "";
        var ref = /r="([A-Z]+)(\d+)"/.exec(attrs);
        if (!ref) continue;
        var col = columnIndex(ref[1]);
        var type = (/t="([^"]*)"/.exec(attrs) || [])[1] || "";
        var value = "";
        if (type === "inlineStr") {
          var inline = /<t\b[^>]*>([\s\S]*?)<\/t>/.exec(inner);
          value = inline ? unescapeXml(inline[1]) : "";
        } else {
          var raw = /<v>([\s\S]*?)<\/v>/.exec(inner);
          value = raw ? unescapeXml(raw[1]) : "";
          if (type === "s") value = strings[Number(value)] || "";
        }
        grid[rowNumber][col] = value;
        if (col > maxCol) maxCol = col;
      }
      if (rowNumber > maxRow) maxRow = rowNumber;
    }
    var table = [];
    var r;
    for (r = 1; r <= maxRow; r++) {
      if (!grid[r]) continue;
      var line = [];
      var filled = false;
      var colIndex;
      for (colIndex = 1; colIndex <= maxCol; colIndex++) {
        var cell = grid[r][colIndex] == null ? "" : String(grid[r][colIndex]);
        if (cell.trim()) filled = true;
        line.push(cell);
      }
      if (filled) table.push(line);
    }
    return table;
  }

  function objectsFrom(table) {
    if (!table.length) return { ok: false, errors: ["The file has no header row."] };
    var headers = table[0].map(function (header) { return String(header || "").trim(); });
    var rows = [];
    var r;
    for (r = 1; r < table.length; r++) {
      var obj = {};
      var used = false;
      var c;
      for (c = 0; c < headers.length; c++) {
        if (!headers[c]) continue;
        var value = table[r][c] == null ? "" : String(table[r][c]).trim();
        if (value) used = true;
        obj[headers[c]] = value;
      }
      if (used) rows.push(obj);
    }
    if (!rows.length) return { ok: false, errors: ["The file has no rows to upload."] };
    return { ok: true, headers: headers, rows: rows };
  }

  function parse(input) {
    var bytes = bytesOf(input);
    if (!bytes || bytes.length < 2 || bytes[0] !== 0x50 || bytes[1] !== 0x4b) {
      return Promise.resolve({ ok: false, errors: ["Upload the Excel template (.xlsx)."] });
    }
    var entries = findZipEntries(bytes);
    var sheet = null;
    var shared = null;
    var i;
    for (i = 0; i < entries.length; i++) {
      if (/xl\/worksheets\/sheet1\.xml$/.test(entries[i].name)) sheet = entries[i];
      if (/xl\/sharedStrings\.xml$/.test(entries[i].name)) shared = entries[i];
    }
    if (!sheet) return Promise.resolve({ ok: false, errors: ["The workbook has no data sheet."] });
    var sharedPromise = shared ? entryBytes(bytes, shared).then(function (xmlBytes) { return sharedStrings(textOf(xmlBytes)); }) : Promise.resolve([]);
    return sharedPromise.then(function (strings) {
      return entryBytes(bytes, sheet).then(function (xmlBytes) {
        return objectsFrom(sheetRows(textOf(xmlBytes), strings));
      });
    }).catch(function () {
      return { ok: false, errors: ["The Excel file could not be read."] };
    });
  }

  var api = { workbook: workbook, parse: parse };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.DHPC_SHEETS = api;
})(typeof window !== "undefined" ? window : global);
