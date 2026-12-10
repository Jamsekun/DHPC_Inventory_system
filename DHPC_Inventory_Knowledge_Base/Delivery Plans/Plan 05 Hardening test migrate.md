# Plan 05 — Hardening, test, and migrate

**Status:** in progress (phases A–B are source in `apps-script/` as of 2026-12-10 and were exercised in memory, including an authenticated admin cancel after 24 hours; phase C has not been run on the named spreadsheet; a live Drive backup has not been created; historical migration has not started)  
**Maps to:** blueprint §21 steps 8–10; §§9, 16–17, 20  
**Target spreadsheet:** `1mebwpx8IJ7H_Fmd746NmN_waftwQDGIlMp4DvNzO6Ro` (DEC-2026-12-09-006)  
**Depends on:** [[Plan 02 Leanbot operations]], [[Plan 03 Materials]], [[Plan 04 Views dashboard reports]]  
**Hard gates:** backup restore, historical migration, and any rewrite of history each wait for an explicit yes; leave `docs/NEW Leanbot Inventory.xlsx` unchanged and untracked.

## Goal

Corrections/cancellations, concurrency hardening, backup/restore, sample-data acceptance, then historical migration and reconciliation — all against the named spreadsheet only.

## Phases

### Phase A — Corrections and cancellations

1. Corrections preserve original history (§9.1).
2. Cancellations follow §9.2; no silent delete of transaction lines.
3. Master-data changes go through `MASTER_DATA_CHANGE_LOG` (§10.3); no permanent deletion of masters.

### Phase B — Concurrency and backup

1. Finish §17 locks, duplicate-submit prevention, and clear success/error messages across modules.
2. Manual backup and restoration per §16; safety backup before restore; record `BACKUP_HISTORY`.
3. Communicate that backup validity is not auto-verified (plan choice).

### Phase C — Sample acceptance

1. Test with sample Leanbot registrations, inspections, movements, and materials transactions (§20.20 / §21).
2. Cover correction/cancellation and recovery paths before any historical import.

### Phase D — Historical migration (gate)

1. Hybrid migration §3.3: latest reliable inventory into masters; usable history into logs. Map old workbook words with the section 3.3 list. Sheet `STATUS` Incomplete means missing parts and lands as Defective. `FOR DEMO` stays in remarks.
2. Do not invent Sold or Leased from the old file. Flag every imported kit whose Sold or Leased value cannot be determined.
3. Flag duplicates, conflicts, missing IDs, unclear dates, unmappable statuses; do not auto-merge ambiguous rows. A checking cell that says Fixed/Replaced does not post a stock movement until someone classifies it as Fixed or Replaced (§3.3, §5.2).
4. Preserve original Excel files unchanged; leave the docs xlsx untracked.
5. Start only after Phase C passes and chat says yes to migrate.

### Phase E — Reconcile

1. Migration review queues and reconciliation until current inventory is trusted.
2. Update [[Hub]] current build when migration is accepted as complete.

## Done when

- Sample acceptance checklist from §20 passes on the named spreadsheet.
- Backup/restore path is exercised once with a safety copy.
- Migration has not started until explicitly approved after that pass.

## Out of scope

AppSheet; changing the Leanbot serial-number key; inventing section 8 authentication.
