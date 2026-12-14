# Session 2026-12-14 live deploy

## Objective

Push the current Apps Script to the locked live project, deploy the existing live web app, migrate `docs/NEW Leanbot Inventory.xlsx` onto the live spreadsheet, and publish GitHub Pages from `main`.

## Work Done

- `apps-script/.clasp.json` was set to the locked live project `1cdrSbzKN-ZByKOGjESUstH0U3X_bTX2lsVW3QMOAkNNbO6zb-D_kp5lk` before the push. `clasp push --force` sent 11 files.
- The existing live web app `AKfycbx-bYbLaUXbrlsI8MSbRfnMh1T1hq711BnJIZKm6lwA4UFxiWLWzZs2fvZe8uEPyGDPVQ` is version 8, description "Live web app with current posting and stock actions". A GET returns `ok` and lists `editField`, `register`, `registerBatch`, `move`, `inspect`, `repair`, `repairBulk`, `materials`, `materialsBatch`, `materialMaster`, `componentStock`, `componentStockBatch`, `correct`, `cancel`, `masterChange`, `backup`, `restore`, `migrate`, and `sheet`.
- `migrateHistoricalInventory` was not called. It still returns the Plan 05 Phase D refusal and does not read the Excel file. Phase C has not passed on the live spreadsheet, and a live Drive backup has not been created. The practice choices in [[Session 2026-12-11 official data practice]] are not a Decision Log row. The live spreadsheet was not opened. `docs/NEW Leanbot Inventory.xlsx` was not read or changed.
- `main` already matched `origin/main`. Nothing new was committed. `site/js/config.js` still names the test copy `1_WitmGJesheXZXfiRg-BCgirHBBoi-n6B0FJ-j-mxHU` and the test web app. The live workbook is not publicly viewable, so the page's visualization read cannot load it.

## Decisions Made

None added.

## Breach Recorded

- The pushed `appsscript.json` sets web app access to `ANYONE_ANONYMOUS`. The version 8 GET answered without a Google sign-in. DEC-2026-12-10-002 expects a signed-in account for the administrator check. [[Session 2026-12-11 test push and Pages]] had left that question open for the live project. This deploy used the source the page already needs for a browser POST.

## Related Notes

- [[Hub]]
- [[Plan 05 Hardening test migrate]]
- [[Session 2026-12-11 official data practice]]
- DEC-2026-12-09-006
- DEC-2026-12-09-007
- DEC-2026-12-11-001
- DEC-2026-12-10-002
