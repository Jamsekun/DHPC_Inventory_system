# Sheet structure

`SheetStructure.gs` is the step 2 catalog from [the plan](../docs/DHPC_Inventory_Complete_Plan.md) section 19 and the field sections cited on each sheet.

Live spreadsheet (DEC-2026-12-09-006): `1mebwpx8IJ7H_Fmd746NmN_waftwQDGIlMp4DvNzO6Ro`. Apps Script project (DEC-2026-12-09-007): [editor](https://script.google.com/u/0/home/projects/1cdrSbzKN-ZByKOGjESUstH0U3X_bTX2lsVW3QMOAkNNbO6zb-D_kp5lk/edit) (id `1cdrSbzKN-ZByKOGjESUstH0U3X_bTX2lsVW3QMOAkNNbO6zb-D_kp5lk`). Catalog tabs were applied on the spreadsheet via Sheets API for Plan 01 Phase B. The revised section 4 and 6 headers were written onto `LEANBOT_MASTER` and `LEANBOT_MOVEMENT_LOG` on 2026-12-09. Phase C seed rows, including `VERSION_MASTER`, were written the same day. Repo `.gs` files target that script project only. This file still does not call `ensureSheetStructure`. Deploy and web app publish wait for an explicit yes.

`.graphifyrc` maps `.gs` to JavaScript so `graphify update .` can read this file without an LLM extract.

## Later, when you ask

1. Spreadsheet and Apps Script project are named (DEC-006 / DEC-007).
2. Sync repo `apps-script/` into that script project when asked; do not create a second project.
3. Deploy or publish a web app only after you ask for that run.

`LeanbotPosting.gs` posts registration, movements, inspections, and repairs. `LeanbotPostingRules.gs` holds the shared status rules. `MaterialsPosting.gs` posts section 7.4 materials lines and refreshes usable stock, damaged stock, stock status, and the three materials views. `MaterialsPostingRules.gs` holds that stock math. None of these files call `ensureSheetStructure`, and none have been synced or run on the spreadsheet. Run `node tests/leanbot-posting-rules.test.js` and `node tests/materials-posting-rules.test.js` to check the rules without a sheet. Dashboard, reports, exports, backup, and migration stay out. Views and logs stay protected in the design data. That protection is not applied to a live sheet.

Sheets whose columns the plan does not list stay names only. `INSPECTION_COMPONENT_DETAILS` keeps the four section 5.2 fields and adds the shared transaction reference, the serial, and the Material ID. That Material ID is the only component-to-stock link. `MASTER_DATA_CHANGE_LOG` has the facts section 10.3 names and no invented record id.

The Leanbot serial number stays text. User IDs stay text in the `USR-0001` form. Material ID is the automatic primary key, and the plan does not fix a text pattern for it.
