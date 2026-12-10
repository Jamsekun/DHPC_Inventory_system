# Session 2026-12-09 plan 03 location fix

## Objective

Fix the Plan 03 status drift and the materials Location ID gap from [[Session 2026-12-09 plan 03 review]]. Do not open the live spreadsheet.

## Work Done

- `MATERIALS_MASTER` Location ID, when set, must be on `LOCATION_MASTER` and must not be a school or a business partner on `PARTNER_MASTER`. `commitMaterialsTransactions_` passes those partner maps into the planner.
- Plan 03 status now says phases A–C are source in `apps-script/` and have not been synced or run on the spreadsheet. [[Hub]] Current build names the same location rule.
- `node --test tests/materials-posting-rules.test.js tests/leanbot-posting-rules.test.js` passed (70 materials assertions, 117 Leanbot assertions).

## Decisions Made

None.

## Mistakes / Problems

The live-sheet gap stays. The calculated view headers are still only in the catalog, and the posting source has not been synced or run. Opening or editing the named spreadsheet waits for an explicit yes.

## Solutions

A school or partner name that is also a location is rejected before any materials line is written. Storage places such as Black Box A still post.

## Next Actions

- Sync `MaterialsPosting.gs`, `MaterialsPostingRules.gs`, and the three calculated view headers to the named spreadsheet only after an explicit yes.

## Related Notes

- [[Plan 03 Materials]]
- [[Hub]]
- [[Session 2026-12-09 plan 03 review]]
- [[Session Index]]
