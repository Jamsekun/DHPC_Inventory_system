# Session 2026-12-10 plan 05 hardening

## Objective

Implement Plan 05 phases A–C as Apps Script source, leave migration and live backup restore unrun, and publish `site/` to GitHub Pages.

## Work Done

- Added `apps-script/HardeningRules.gs` and `apps-script/Hardening.gs`.
- Within 24 hours, only the posting user can correct or cancel. The original movement, inspection, repair, and materials lines stay. A correction of the latest location updates the master and writes `AUDIT_LOG` with the previous and new values. A cancel marks the reference in `AUDIT_LOG`, restores the previous Leanbot location or the previous completed inspection, and drops the reference from operational monthly totals. A later transaction blocks automatic reversal.
- After 24 hours the source refuses. It does not treat a `USER_MASTER` role as an administrator.
- Master changes append `MASTER_DATA_CHANGE_LOG`. A delete request is refused. Exact duplicate names are blocked. Similar names warn unless the request overrides them.
- Manual backup appends `BACKUP_HISTORY` and says integrity was not checked. Restore requires `confirmRestore` `RESTORE`, writes a safety backup first, and does not replace `BACKUP_HISTORY`. `migrateHistoricalInventory` refuses and does not read the Excel file. `mapHistoricalWords_` only classifies the section 3.3 words.
- `node tests/hardening.test.js` passed (67 assertions) on an in-memory sheet. The other posting, materials, views, and page checks passed. No live spreadsheet call and no Drive copy.

## Decisions Made

None. Completing this work is not a lock. The open question on Leanbot corrections stays open: the administrator path is still unproven.

## Mistakes / Problems

Section 9 asks for an administrator after 24 hours. Section 8 does not say how that person is proven. The source refuses that path instead of inventing a login.

## Solutions

The 24-hour same-user path follows section 9. The later path returns `ADMIN_UNPROVEN` and writes nothing.

## Next Actions

- Sync and Apps Script deploy still wait for an explicit yes. No web app URL is named.
- Running backup or restore against the named spreadsheet, including a Drive copy, waits for an explicit yes.
- Historical migration waits for an explicit yes after sample acceptance on that spreadsheet. Phase C has not been run there.
- GitHub Pages publishes `site/` only. The page remains labeled sample data.

## Related Notes

- [[Plan 05 Hardening test migrate]]
- [[Hub]]
- [[Open Questions]]
