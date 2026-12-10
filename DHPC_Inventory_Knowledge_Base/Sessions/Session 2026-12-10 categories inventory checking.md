# Session 2026-12-10 categories inventory checking

## Objective

Lock Components and Materials, show the Leanbot master on Inventory, move the checking template onto the repair form as an Excel file, and seed the named test copy.

## Work Done

- Locked DEC-2026-12-10-001. Components are Leanbot parts with no unit. Materials are office materials with a unit. The section 7.3 names stay inactive history.
- The catalog now has headers for `COMPONENT_MASTER`, `MATERIAL_CATEGORY_MASTER`, `LEANBOT_INPUT`, `LEANBOT_CHECKING_INPUT`, `LEANBOT_MOVEMENT_INPUT`, `MATERIALS_INPUT`, `SYSTEM_CONFIG`, and `BACKUP_HISTORY`.
- Overview counts deployable, already deployed, not deployable, and under repair. Inventory lists the sample Leanbot master with Year Arrived, kit type, and version filters, then Components and Materials. Tables page 10, 25, or 50 rows, with Back and Next.
- The checking download is `leanbot-repair-checking.xlsx` on the repair form, with Version and part dropdowns. The Leanbot Repairs list no longer has that button.
- Read `DHPC_Inventory_System TEST COPY` (`1_WitmGJesheXZXfiRg-BCgirHBBoi-n6B0FJ-j-mxHU`). It has the 37 catalog tabs plus `Sheet1`. `LEANBOT_MASTER` has `TEST-LB-0001` (Not Deployable, In Storage, Defective) and `TEST-LB-7265` (Already Deployed, Deployed, Functional). Year Arrived is blank on both. `MATERIALS_MASTER` has headers and no stock rows. `COMPONENT_MASTER`, `MATERIAL_CATEGORY_MASTER`, `LEANBOT_INPUT`, `LEANBOT_CHECKING_INPUT`, `LEANBOT_INVENTORY_VIEW`, `SYSTEM_CONFIG`, `REPORT_HISTORY`, and `DASHBOARD` have no header row.

## Decisions Made

- DEC-2026-12-10-001.

## Mistakes / Problems

- DEC-2026-12-09-013 still says Leanbot Repairs downloads a CSV. This chat moved that download to the repair form and made it Excel, because that was the instruction with the two screenshots. The decision text was left unchanged.
- DEC-2026-12-09-006 still names the live spreadsheet. This chat was told to seed the test copy. The live file was not opened.
- Writes to the test copy did not stay connected. The seed rows are not on the sheet.
- The browser tab could not open the local page. A node stand-in loaded the page script and confirmed the deployable sentence, a first page of 10 Leanbots, and a first page of 10 stock rows.

## Solutions

- The page and the catalog match the lock. A later connected write can put the same headers and seed rows on the test copy without touching the live file.

## Next Actions

- Write the seed on the test copy when the sheet connection stays up: component names, office materials at James room, category rows, and the headers the empty tabs are missing.
- Do not deploy the Apps Script project until that is asked. The `/dev` URL was not updated.

## Related Notes

- [[Decision Log]]
- [[Hub]]
- [[Plan 03 Materials]]
