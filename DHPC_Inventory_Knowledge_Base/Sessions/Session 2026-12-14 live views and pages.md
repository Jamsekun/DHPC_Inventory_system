# Session 2026-12-14 live views and pages

## Objective

Refresh the live calculated views and publish GitHub Pages against the live spreadsheet and the live web app.

## Work Done

- `foldMaterialBalances_` leaves a line whose Processed By is `Historical migration` inside Beginning Stock. A later release still counts. Materials tests: 126 passed.
- `apps-script/.clasp.json` named the locked live project. `clasp push --force` sent 11 files. The existing live web app is version 9. A GET lists `views`.
- POST `views` returned `{"ok":true,"pendingAdded":[]}`. A public read after that showed MAT-0009 usable 8, MAT-0010 usable 5, MAT-0019 usable 55, MAT-0027 usable 11, and MAT-0030 usable 2, each Normal. MAT-0020 usable is 0 and Out of Stock. `LEANBOT_INVENTORY_VIEW` counts 654 serials. `DASHBOARD` has 74 rows.
- `site/js/config.js` names the live spreadsheet `1mebwpx8IJ7H_Fmd746NmN_waftwQDGIlMp4DvNzO6Ro` and the live web app. A visualization query for `LEANBOT_MASTER` returned status ok, including serial `TEST-LB-0001` as text.

## Decisions Made

None added.

## Related Notes

- [[Hub]]
- [[Session 2026-12-14 live import done]]
- DEC-2026-12-09-006
- DEC-2026-12-09-007
- DEC-2026-12-11-001
