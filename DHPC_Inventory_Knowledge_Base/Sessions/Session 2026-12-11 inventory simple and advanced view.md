# Session 2026-12-11 inventory simple and advanced view

- Date: 2026-12-11
- Target: `site/` (`index.html`, `css/styles.css`, `js/app.js`) and `apps-script/WebApp.gs`

## What changed

- Added a Simple view / Advanced view toggle switch button (`#leanbot-view-toggle`) above the Leanbots table in the Inventory section (`site/index.html`, `site/css/styles.css`, `site/js/app.js`).
- Simple view keeps the 7 default columns: Serial number, Year arrived, Kit type, Version, Deployability, Current status, Overall condition.
- Advanced view displays all 21 `LEANBOT_MASTER` columns in the requested order with horizontal scrolling via `.table-scroll`.
- Updated `readBoundSheet_()` in `apps-script/WebApp.gs` so each Leanbot payload includes all 21 `LEANBOT_MASTER` fields when reading from the connected spreadsheet.
- Pushed and deployed the updated Apps Script to the test project (`DHPC_System_Test`), and published the changes to GitHub.
- The page reads Leanbot rows through `site/js/sheet-read.js`, so that file maps the same 21 fields.
- Advanced view keeps the Serial Number column pinned. Its background is the page color so columns scrolling underneath do not show through.
- The Leanbots toolbar has a serial-number search. It matches any part of the serial as text, including leading zeros.
