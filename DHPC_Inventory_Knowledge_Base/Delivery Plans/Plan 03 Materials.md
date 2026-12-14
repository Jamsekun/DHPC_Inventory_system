# Plan 03 — Materials

**Status:** in progress (phases A–C are source in `apps-script/` as of 2026-12-10; Hub records the materials view headers and the office-material seed on the live sheet; a materials transaction post on that sheet is not recorded)  
**Maps to:** blueprint §21 step 5; §7; materials parts of §§11–12  
**Target spreadsheet:** `1mebwpx8IJ7H_Fmd746NmN_waftwQDGIlMp4DvNzO6Ro` (DEC-2026-12-09-006)  
**Depends on:** [[Plan 01 Live sheet foundation]]; posting patterns from [[Plan 02 Leanbot operations]]  
**Hard gates:** all materials writes go only to the named spreadsheet.

## Goal

Materials master, append-only transactions, usable/damaged stock rules, and low/out-of-stock calculated views on the named sheet.

## Phases

### Phase A — Master and reference

1. Operate on `MATERIALS_MASTER`, `MATERIAL_CATEGORY_MASTER`, `UOM_MASTER` as the catalog created them.
2. Material ID is the automatic primary key, stored as text `MAT-0001`. That pattern was chosen on 2026-12-14. The blueprint does not name it. An id is not reused and is not edited. Unit of measurement cannot change after the first stock line. `Active/Inactive` deactivates the row. Blank stays Active. Inactive blocks a new stock line. The row is not deleted.
3. One fixed UOM per material from approved dropdowns (§7.5).
4. `MATERIALS_MASTER` Location ID, when set, is a physical location from `LOCATION_MASTER`. It is not an assigned school or a business partner.

### Phase B — Transactions

1. Post all §7.4 transaction types into `MATERIALS_TRANSACTION_LOG`.
2. Recheck stock under lock immediately before post; block negative usable stock.
3. Damaged stock excluded from usable; bulk lines all-or-nothing.
4. Prefer opening balance as an opening-balance transaction as well as Beginning Stock on the master (§7.2).
5. A Leanbot `Fixed` action posts no materials line. `Replaced` posts a usable release of 1 and a newly damaged quantity of 1. `Added` posts a usable release of 1 and leaves damaged stock unchanged. `Disposed` on the old part posts a damaged disposal of 1 (§5.2, §7.5). Those lines use the Leanbot transaction reference. A storeroom unit that becomes damaged still transfers from usable to damaged.

### Phase C — Stock status and views

1. Calculate Current Usable Stock and Damaged Stock per §7.5.
2. Stock Status compares minimum to usable only (§7.6).
3. Refresh `LOW_STOCK_VIEW` and `OUT_OF_STOCK_VIEW` (and materials inventory view) from transactions, not hand edits.

## Done when

- Sample materials receive/release/adjust posts keep balances correct under concurrency.
- Negative usable stock cannot post.
- Low and out-of-stock views match calculated usable stock.

## Out of scope

Leanbot registration, movements, and inspections, except the stock lines §5.2 names. Monthly report PDF/email, backup, migration, AppSheet.
