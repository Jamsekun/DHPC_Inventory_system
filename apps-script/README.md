# Sheet structure

`SheetStructure.gs` is the step 2 catalog from [the plan](../docs/DHPC_Inventory_Complete_Plan.md) section 19 and the field sections cited on each sheet.

Live spreadsheet (DEC-2026-12-09-006): `1mebwpx8IJ7H_Fmd746NmN_waftwQDGIlMp4DvNzO6Ro`. Apps Script project (DEC-2026-12-09-007): [editor](https://script.google.com/u/0/home/projects/1cdrSbzKN-ZByKOGjESUstH0U3X_bTX2lsVW3QMOAkNNbO6zb-D_kp5lk/edit) (id `1cdrSbzKN-ZByKOGjESUstH0U3X_bTX2lsVW3QMOAkNNbO6zb-D_kp5lk`). Catalog tabs/headers were applied on the spreadsheet via Sheets API for Plan 01 Phase B. Repo `.gs` files target that script project only. This file still does not call `ensureSheetStructure`. Deploy and web app publish wait for an explicit yes.

`.graphifyrc` maps `.gs` to JavaScript so `graphify update .` can read this file without an LLM extract.

## Later, when you ask

1. Spreadsheet and Apps Script project are named (DEC-006 / DEC-007).
2. Sync repo `apps-script/` into that script project when asked; do not create a second project.
3. Deploy or publish a web app only after you ask for that run.

Step 2 stops before transaction posting, inspections, materials stock logic, the dashboard, reports, exports, backup, and migration. Views and logs stay protected in the design data. That protection is not applied to a live sheet.

Sheets whose columns the plan does not list are created as names only when the function runs. Their headers are not invented. `INSPECTION_COMPONENT_DETAILS` has the four section 5.2 fields. Linking keys are not in the plan, so they are not in the catalog. `MASTER_DATA_CHANGE_LOG` has the facts section 10.3 names and no invented record id.

The Leanbot serial number stays text. User IDs stay text in the `USR-0001` form. Material ID is the automatic primary key, and the plan does not fix a text pattern for it.
