# Plan 01 — Live sheet foundation

**Status:** in progress (Phase C seed written 2026-12-09; Hub records Phase D protections applied 2026-12-10; Done when tabs and revised headers are met)  
**Maps to:** blueprint §21 steps 1–2; sheet inventory §19; field sections cited in `apps-script/SheetStructure.gs`  
**Target spreadsheet:** `1mebwpx8IJ7H_Fmd746NmN_waftwQDGIlMp4DvNzO6Ro`  
**URL:** https://docs.google.com/spreadsheets/d/1mebwpx8IJ7H_Fmd746NmN_waftwQDGIlMp4DvNzO6Ro/edit  
**Depends on:** catalog already in `apps-script/SheetStructure.gs`  
**Apps Script project:** `1cdrSbzKN-ZByKOGjESUstH0U3X_bTX2lsVW3QMOAkNNbO6zb-D_kp5lk` (DEC-2026-12-09-007) — https://script.google.com/u/0/home/projects/1cdrSbzKN-ZByKOGjESUstH0U3X_bTX2lsVW3QMOAkNNbO6zb-D_kp5lk/edit  
**Hard gates:** syncing code into that project and deploying a web app still wait for an explicit yes.

## Goal

Create or update every tab and named header from the catalog on the named spreadsheet only. No transaction posting in this plan.

## Phases

### Phase A — Bind and confirm

1. Confirm the Drive file above is the DHPC inventory workbook (named).
2. Use the named Apps Script project only (DEC-2026-12-09-007). Sync `apps-script/` into it when asked; do not create a second script project.
3. Do not create a second spreadsheet for structure.

### Phase B — Run sheet structure — done 2026-12-09

1. Applied the catalog to the named spreadsheet via Sheets API (same tabs/headers as `ensureSheetStructure`).
2. Created 37 §19 tabs with headers where the plan lists columns. Did not invent columns.
3. Leanbot serial and User ID columns set as text. Name-only tabs have no invented headers. Default `Sheet1` left in place.
4. Those headers were the catalog from before the section 4 and 6 revision. Phase B live headers later replaced the assigned-partner, organization, and custodian header cells. Do not treat this Phase B pass as matching the revised fields.

### Phase B catalog revision — done in the repo 2026-12-09

1. `LEANBOT_MASTER` in `apps-script/SheetStructure.gs` now follows section 4.1: Current Physical Location ID, Assigned School ID, Assigned Business Partner ID, and Sold or Leased. Sold or Leased stays a stored field and is not a dropdown.
2. `LEANBOT_MOVEMENT_LOG` now follows section 6.2: previous and new physical location, assigned school, and assigned business partner.
3. The section 6.1 movement list now includes Pull-out, Repair will not be attempted again, and Transfer between schools, offices, or storage locations. The section 5.2 action list uses `Fixed` (DEC-2026-12-09-009).
4. `ensureSheetStructure` was not run in that pass. The named spreadsheet, Apps Script project, and `site/` were not changed in that pass.

### Phase B live headers — done 2026-12-09

1. Wrote the revised catalog headers onto `LEANBOT_MASTER` (`A1:X1`) and `LEANBOT_MOVEMENT_LOG` (`A1:N1`) in workbook `DHPC_Inventory_System` (`1mebwpx8IJ7H_Fmd746NmN_waftwQDGIlMp4DvNzO6Ro`). Rows under those headers were empty.
2. Serial Number stayed text: column A on `LEANBOT_MASTER`, column B on `LEANBOT_MOVEMENT_LOG`. The header row stayed frozen. Other tabs were left as Phase B created them.
3. Apps Script was not synced. No rows were seeded. Protections were not applied. `site/` was not changed.

### Phase C — Seed reference data — written 2026-12-09

1. The revised headers are on the named spreadsheet. This pass seeded only names the user supplied, plus the closed lists the plan already names, plus five units chosen in that pass.
2. `DROPDOWN_OPTIONS` has one column per closed list in sections 4.2, 4.3, 5.2, 6.1, 7.4, and 7.6: Deployability, Current Status, Overall Condition, Presence, Functionality, Action, Movement Type, Material Transaction Type, Stock Bucket, and Stock Status. It does not copy masters. Sold or Leased, material categories, and Active/Inactive are not columns on that tab.
3. `LOCATION_MASTER` column `Location Name` holds Black Box A, Black Box B, Brown Box A, James room, and each of the 22 school names. Business partners are not locations.
4. `PARTNER_MASTER` columns are `Partner Name` and `Partner Kind` (`School` or `Business Partner`). The 22 schools and four business partners are separate rows. Kit types are Standard Kit, Advanced kit, and IoT kit. Sample users are USR-0001 James Balolong Admin Active, USR-0002 Juis Astronomo User Active, USR-0003 Miss Bev Admin Active, and USR-0004 Hillard Genovia User Inactive. Created and updated fields were left blank. Units are Boxes, pieces, sets, packs, rolls, meters, and liters. Boxes and pieces were named by the user. The other five were chosen in this pass.
5. `VERSION_MASTER` columns are `Kit Type` and `Version`. Standard Kit, Advanced kit, and IoT kit each have V1, V2, and V3.
6. Those kit types, versions, location names, schools, and business partners are the dropdown choices on the transaction forms. Kit type, version, physical location, assigned school, and assigned business partner are not free text. Physical location choices are the four DHPC places plus each school. Assigned school and assigned business partner stay on their own lists.
7. No historical Leanbots or materials stock were imported. Material categories stayed unseeded. Section 8 auth stays open. These headings are not a plan column list. `headersAreComplete` stays false.

### Phase D — Protection intent — recorded 2026-12-09

1. Recorded the logs and views that stay protected. The names are the catalog classes `DHPC_PROTECTION.log` and `DHPC_PROTECTION.view` in `apps-script/SheetStructure.gs`. Each stays locked from ordinary direct editing. Hub records these protections as applied on the named spreadsheet on 2026-12-10.

Logs — append-only. Catalog intent cites blueprint §2 (transaction database is append-only history) and §10.3 (audit logs are not editable through normal forms). §15.1 lets users view transaction history without directly editing the logs. §20 items 7 and 12 keep inspection history and correction history permanent. §19 lists these transaction-database sheets:

- `LEANBOT_MOVEMENT_LOG` (§6.2)
- `LEANBOT_INSPECTION_LOG` (§5.3)
- `INSPECTION_COMPONENT_DETAILS` (§5.2)
- `LEANBOT_REPAIR_LOG` (§19; keep beside the §6.1 Repair/maintenance movement)
- `MATERIALS_TRANSACTION_LOG` (§7.4)
- `AUDIT_LOG` (§18, §10.3)
- `MASTER_DATA_CHANGE_LOG` (§10.3)

Views — calculated outputs. Blueprint §12 lists these protected views and says users must not manually edit them. §20 item 15 requires automated views to be protected from direct editing. §19 repeats the same names. `PENDING_SERIAL_REVIEW` also follows §3.2. `TRANSACTION_HISTORY_VIEW` also follows §15.1.

- `LEANBOT_INVENTORY_VIEW` (§12)
- `MATERIALS_INVENTORY_VIEW` (§12)
- `LEANBOT_DEFECTIVES_VIEW` (§12)
- `LEANBOT_DEPLOYMENT_VIEW` (§12)
- `LOW_STOCK_VIEW` (§12)
- `OUT_OF_STOCK_VIEW` (§12)
- `PENDING_SERIAL_REVIEW` (§12, §3.2)
- `TRANSACTION_HISTORY_VIEW` (§12, §15.1)

2. Apply sheet protections only when asked; do not treat protection as posting logic.

## Done when

- The named spreadsheet has the §19 tab set the catalog knows how to create.
- The named spreadsheet's `LEANBOT_MASTER` and `LEANBOT_MOVEMENT_LOG` headers match the revised section 4 and 6 fields.
- No live transaction API yet.
- Hub notes that this spreadsheet is connected and structure was run (after it actually runs).

## Out of scope

Transaction posting, site Submit wiring, inspections logic, materials stock math, dashboard, reports, migration.
