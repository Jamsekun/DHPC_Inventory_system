# Session 2026-12-10 plan 05 review

## Objective

Review [[Plan 05 Hardening test migrate]] against the accepted [[Decision Log]] and blueprint §§3.3, 9, 10.3, 16, 17, and 20, then fix the drifts and the gaps the plan already settles. Do not open the live spreadsheet, do not deploy, and do not start historical migration.

## Work Done

- Compared phases A–E with `apps-script/Hardening.gs`, `apps-script/HardeningRules.gs`, and `tests/hardening.test.js`.
- `node tests/hardening.test.js` passed (89 assertions) on an in-memory sheet. No live spreadsheet call and no Drive copy.
- `AUDIT_LOG` `headersAreComplete` is true and matches section 18. `BACKUP_HISTORY` and `MASTER_DATA_CHANGE_LOG` stay `headersAreComplete: false` because the blueprint does not name those columns. Sections 4 and 6 were not part of this change.

| finding | file and line | decision or plan section | status |
| --- | --- | --- | --- |
| Status said phases A–C were source and that backup restore had not started. Phase C has not run on the named spreadsheet. Backup and restore source exists and was exercised in memory. | `DHPC_Inventory_Knowledge_Base/Delivery Plans/Plan 05 Hardening test migrate.md` line 3 | Plan 05 status; [[Hub]] Current build | drift |
| The open question still said the posting source had no correction or cancellation. | `DHPC_Inventory_Knowledge_Base/Open Questions.md` lines 47–57 | §9; [[Open Questions]] | drift |
| A selected name could change `Access Level / Role` on `USER_MASTER`. | `apps-script/Hardening.gs` lines 220–225 | DEC-2026-12-09-002; §8.3 | breach |
| `STATUS` Complete became Functional even when the condition was not Functional, and an unknown status was not flagged. | `apps-script/HardeningRules.gs` lines 156–168 | §3.3; Plan 05 Phase D item 1 | gap |
| Duplicate serials, missing serials, and unclear dates were not flagged. The import still refuses. | `apps-script/HardeningRules.gs` lines 188–209 | §3.3; Plan 05 Phase D item 3 | gap |
| A cancel audit stored an empty Previous Value, so the reversal was not recorded. | `apps-script/Hardening.gs` line 160 | §9.2 | gap |
| A similar-name override posted without marking the change log as an override. | `apps-script/Hardening.gs` lines 254–260 | §10.3 | gap |
| `KIT_COMPONENT_CONFIG` could not be changed through `MASTER_DATA_CHANGE_LOG`. | `apps-script/Hardening.gs` lines 193–243 | §10.2; §10.3 | gap |
| A live backup copy did not require a Drive folder, and `makeCopy` left the file outside that folder. | `apps-script/Hardening.gs` lines 592–643 | §16 | gap |
| Sample acceptance has not been run on the named spreadsheet. | `tests/hardening.test.js` | Plan 05 Phase C; §20 item 20; Done when | gap |
| Restore applies a payload. It does not read a Drive backup file. No folder id is named, so no Drive file is created. | `apps-script/Hardening.gs` `restoreInventoryBackup` | §16; Plan 05 Done when | gap |
| Historical import and reconciliation have not started. | `apps-script/Hardening.gs` `migrateHistoricalInventory` | Plan 05 Phases D and E | gap |
| `KIT_COMPONENT_CONFIG` has no Active/Inactive column, so a checklist row cannot be deactivated without adding a column the blueprint does not name. | `apps-script/SheetStructure.gs` `KIT_COMPONENT_CONFIG` | §10.3 | gap |

Checked and left as they are:

- Within 24 hours, only the posting user can correct or cancel. The original log line stays. After 24 hours the source returns `ADMIN_UNPROVEN`.
- Materials quantity is not overwritten. Cancelling the latest materials line recalculates stock and leaves both log lines.
- Master delete is refused. Exact duplicate names are blocked. Inactive kit types stay on the sheet.
- Backup and restore in memory record `BACKUP_HISTORY`, require `confirmRestore` `RESTORE`, write the safety backup first, and say integrity was not checked.
- `migrateHistoricalInventory` still refuses and does not read the Excel file.
- Locks, duplicate `clientSubmissionId` replay, and the lock-timeout message already cover Leanbot, materials, views, and hardening posts.

The drift rows and the first six gap rows were fixed in this session. The breach was fixed by refusing the role change, which DEC-2026-12-09-002 already requires. The last four rows stay open. They need a named Drive folder, a yes to run on the spreadsheet, or a column the blueprint does not name.

## Decisions Made

None. Completing this work is not a lock. The administrator path stays open.

## Mistakes / Problems

Section 9 asks for an administrator after 24 hours. Section 8 does not say how that person is proven. The source still refuses that path.

## Solutions

The status line and the open question now match the source. The 24-hour path records a reversal, logs a similar-name override, edits checklist rows without deleting them, and maps Complete only with a Functional condition. A live Drive copy waits for a folder id.

## Next Actions

- Sync and Apps Script deploy still wait for an explicit yes. No web app URL is named.
- Running backup or restore against the named spreadsheet waits for an explicit yes and a designated Drive folder id.
- Historical migration waits for an explicit yes after sample acceptance on that spreadsheet.
- Do not add an Active/Inactive column to `KIT_COMPONENT_CONFIG` until a decision names it.

## Related Notes

- [[Plan 05 Hardening test migrate]]
- [[Hub]]
- [[Open Questions]]
- [[Decision Log]]
