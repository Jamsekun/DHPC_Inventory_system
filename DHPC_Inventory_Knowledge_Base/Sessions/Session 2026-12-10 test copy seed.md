# Session 2026-12-10 test copy seed

## Objective

Seed the page sample from `site/js/data.js` onto the test copy and use the named test web app. Do not open the live spreadsheet.

## Work Done

- Test copy: `1_WitmGJesheXZXfiRg-BCgirHBBoi-n6B0FJ-j-mxHU`. Test web app: the `/exec` URL named in this chat.
- Ping returned the current action list.
- The first register of `SAMPLE-LB-001` wrote the master row, then returned `MISSING_COLUMN` because the view tabs had no headers. Those catalog headers were written on `LEANBOT_INVENTORY_VIEW`, `LEANBOT_DEFECTIVES_VIEW`, `LEANBOT_DEPLOYMENT_VIEW`, `TRANSACTION_HISTORY_VIEW`, and `DASHBOARD`.
- Registers `SAMPLE-LB-002` through `SAMPLE-LB-016` returned ok, references `TXN-0009` through `TXN-0023`. A second register of `SAMPLE-LB-001` returned `DUPLICATE_SERIAL`.
- The test copy now lists `TEST-LB-0001`, `TEST-LB-7265`, and `SAMPLE-LB-001` through `SAMPLE-LB-016`. `SAMPLE-LB-001` is Standard Kit, V1, year 2024, at James room. The inventory view and dashboard refreshed. Dashboard total is 18.
- Nineteen office-material rows from the page sample are on `MATERIALS_MASTER`. Twenty-seven component names are on `COMPONENT_MASTER`. The web app has no materials action, so those rows were written on the sheet.
- The page post box starts with the test web app URL. Overview, Inventory, Repairs, and History still read `js/data.js`. The repair list was not posted as repair transactions.

## Decisions Made

None. The live spreadsheet in DEC-2026-12-09-006 was not opened. The locked Apps Script project was not redeployed.

## Mistakes / Problems

The first register committed the Leanbot row and then failed the view refresh, because the view tabs had no header row. Later successful registers refreshed the views, including that first row.

## Solutions

Write the catalog headers before the rest of the registers. The duplicate check then refused a second `SAMPLE-LB-001`.

## Next Actions

- The page lists still come from `js/data.js`. This web app has no read action, so the lists do not load from the sheet.
- Component quantities on the page have no quantity column on `COMPONENT_MASTER`.
- Do not deploy the locked Apps Script project until that is asked.

## Related Notes

- [[Hub]]
- [[Decision Log]]
- [[Plan 02 Leanbot operations]]
