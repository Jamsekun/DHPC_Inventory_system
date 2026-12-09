# Plan 01 — Live sheet foundation

**Status:** in progress (catalog headers match revised §4 and §6 as of 2026-12-09; the live sheet still has the Phase B headers until a structure run is asked; Phase D protection list recorded and not applied; Phase C blocked until that run and until seed values are named)  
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
4. Those headers are the catalog from before the section 4 and 6 revision. The live sheet still has one assigned partner and a custodian. Do not treat Phase B as matching the revised fields.

### Phase B catalog revision — done in the repo 2026-12-09

1. `LEANBOT_MASTER` in `apps-script/SheetStructure.gs` now follows section 4.1: Current Physical Location ID, Assigned School ID, Assigned Business Partner ID, and Sold or Leased. Sold or Leased stays a stored field and is not a dropdown.
2. `LEANBOT_MOVEMENT_LOG` now follows section 6.2: previous and new physical location, assigned school, and assigned business partner.
3. The section 6.1 movement list now includes Pull-out, Repair will not be attempted again, and Transfer between schools, offices, or storage locations. The section 5.2 action list uses `Fixed` (DEC-2026-12-09-009).
4. `ensureSheetStructure` was not run. The named spreadsheet, Apps Script project, and `site/` were not changed.

### Phase C — Seed reference data

1. Wait until a later message asks for the structure run that writes these revised headers onto the named spreadsheet. The catalog already has them. The live sheet still has the Phase B headers.
2. `DROPDOWN_OPTIONS` receives only the closed lists named in sections 4.2, 4.3, 5.2, 6.1, 7.4, and 7.6. It does not copy masters.
3. `LOCATION_MASTER` is the physical-location dropdown. Values may be a school name or a DHPC place such as Black Box A. `PARTNER_MASTER` holds schools and business partners as separate rows. Sold or Leased is a field on the kit, not a dropdown list.
4. Seed locations, schools, business partners, kit types, versions, and sample `USER_MASTER` rows only from names the plan or the user has supplied. Do not import historical Leanbots or materials stock.
5. Section 8 auth stays open; a selected name attributes actions and is not a login.

### Phase D — Protection intent — recorded 2026-12-09

1. Recorded the logs and views that stay protected. The names are the catalog classes `DHPC_PROTECTION.log` and `DHPC_PROTECTION.view` in `apps-script/SheetStructure.gs`. Each stays locked from ordinary direct editing. Live sheet protections stay unapplied until a later request.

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
- The catalog matches the revised section 4 and 6 fields. The live sheet still has the Phase B headers until a structure run is asked.
- No live transaction API yet.
- Hub notes that this spreadsheet is connected and structure was run (after it actually runs).

## Out of scope

Transaction posting, site Submit wiring, inspections logic, materials stock math, dashboard, reports, migration.
