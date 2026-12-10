# Plan 04 — Views, dashboard, and reports

**Status:** in progress (phases A–D are source in `apps-script/` as of 2026-12-10; Hub records the view and dashboard headers on the live sheet; triggers, snapshot writes, and PDF or Excel files were not run)  
**Maps to:** blueprint §21 steps 6–7 and export half of 8; §§12–15  
**Target spreadsheet:** `1mebwpx8IJ7H_Fmd746NmN_waftwQDGIlMp4DvNzO6Ro` (DEC-2026-12-09-006)  
**Depends on:** [[Plan 02 Leanbot operations]] and [[Plan 03 Materials]] posting enough sample data to derive views  
**Hard gates:** report triggers and snapshot writes only on the named spreadsheet; protections wait for an explicit ask if separate from generation. The static shell in `site/dashboard.html` and `site/monthly.html` can exist before those views are calculated. Figures appear only after a later message names a read. The pages do not invent counts and do not write `MONTHLY_REPORT`.

## Goal

Calculated Leanbot and materials views, dashboard figures, monthly report/snapshot/retry, and transaction search/export — all derived from the named sheet’s masters and logs.

## Phases

### Phase A — Automated views

1. Derive `LEANBOT_INVENTORY_VIEW`, defectives, deployment, pending serial review, transaction history from masters/logs (§12).
2. Derive materials inventory view alongside Plan 03 stock views.
3. Protect views from ordinary direct editing when asked (§20.15).

### Phase B — Dashboard

1. Implement the seven §13 summary areas. Location summary and the filters are three facts: assigned school, business partner, and physical location.
2. Deployability figures follow section 4.2. Already Deployed means a school is assigned, including while Under Repair and after a Sold kit will not be repaired again.
3. Figures come from the same calculated sources as the views; no parallel hand-maintained totals.

### Phase C — Monthly reports

1. Contents and charts per §§14.1–14.2; time zone Asia/Manila (§14.3).
2. Time-driven trigger plus recovery/check so a missed run can be recovered (§14.3).
3. Snapshots permanent; a corrected report is a separate save, never overwrite original (§14.3).
4. Write `MONTHLY_REPORT`, `MONTHLY_SNAPSHOT`, `REPORT_HISTORY` on the named spreadsheet only.

### Phase D — Search and export

1. Advanced search per §15.1 without granting log edit rights.
2. Excel exports follow §15.2 and the permission model once section 8 mechanism is locked; until then, attribute-only access stays as today.

## Done when

- Views and dashboard match sample posted data.
- A monthly run can create a snapshot and retry a missed run without destroying the original snapshot.
- Search/export read history without editing append-only logs.

## Out of scope

Backup/restore UI, historical migration, privilege escalation design, AppSheet.
