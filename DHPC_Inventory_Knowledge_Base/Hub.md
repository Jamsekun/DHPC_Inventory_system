# Hub

Links:

- [[Plan]] and the spec at [docs/DHPC_Inventory_Complete_Plan.md](../docs/DHPC_Inventory_Complete_Plan.md)
- [[Decision Log]]
- [[Open Questions]]
- [[Backlog]]
- Lessons: no lesson notes yet. A lesson file is `Lessons/LL-YYYY-MM-DD-NNN Short title.md`.
- [[Session Index]]

## Current build

Delivery is five plans: [[Plan 01 Live sheet foundation]] through [[Plan 05 Hardening test migrate]] (DEC-2026-12-09-005). Index: [[Delivery Plans/README]].

Live spreadsheet (DEC-2026-12-09-006): [DHPC inventory workbook](https://docs.google.com/spreadsheets/d/1mebwpx8IJ7H_Fmd746NmN_waftwQDGIlMp4DvNzO6Ro/edit). Apps Script project (DEC-2026-12-09-007): [script editor](https://script.google.com/u/0/home/projects/1cdrSbzKN-ZByKOGjESUstH0U3X_bTX2lsVW3QMOAkNNbO6zb-D_kp5lk/edit). Structure catalog is `apps-script/SheetStructure.gs`. Plan 01 Phase B applied: 37 §19 tabs. `LEANBOT_MASTER` and `LEANBOT_MOVEMENT_LOG` now have the revised section 4 and 6 headers, and Leanbot serial columns stay text. Phase C seeded the four DHPC places plus each school as a location, partners, kit types with V1–V3 on each, units, four sample users, and the closed dropdown lists. Default `Sheet1` remains unused. Protections (Phase D) are not applied. Deploy still waits for an explicit yes.

Plan 02 phases A–D are source in `apps-script/LeanbotPosting.gs` and `apps-script/LeanbotPostingRules.gs`. They have not been synced or run on the spreadsheet. Sample posts, deploy, and a web app URL are still blocked. `site/` still does not post.

Plan 03 phases A–C are source in `apps-script/MaterialsPosting.gs` and `apps-script/MaterialsPostingRules.gs`. A materials post appends `MATERIALS_TRANSACTION_LOG`, blocks negative usable and damaged stock, and refreshes `MATERIALS_MASTER` balances plus `MATERIALS_INVENTORY_VIEW`, `LOW_STOCK_VIEW`, and `OUT_OF_STOCK_VIEW`. Material ID is not generated. The catalog now has headers for those three views, from the fields sections 7.2 and 7.6 already name. That source has not been synced or run on the spreadsheet. The live sheet does not yet have the new view headers.

`site/` is one static dashboard (`index.html`, `css/styles.css`, `js/app.js`, `js/charts.js`, `js/data.js`). The four movement forms and the unconnected summary and monthly shells were removed after an explicit direction, recorded in [[Session 2026-12-09 sample dashboard]]. Figures come from labeled sample rows in `js/data.js`. They are not the spreadsheet. Nothing on the page posts. DEC-2026-12-09-003 is unchanged: the sheet remains the only inventory record, and a web app URL is still required before the page can read or write it.

Plan section 8 is still open. A selected name from USER_MASTER attributes the action and is not a login.
