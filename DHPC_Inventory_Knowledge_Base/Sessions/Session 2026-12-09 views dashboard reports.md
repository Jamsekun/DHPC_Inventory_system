# Session 2026-12-09 views dashboard reports

## Objective

Implement Plan 04 phases A–D as Apps Script source: calculated views, dashboard figures, monthly snapshots, and transaction search/export.

## Work Done

- Added `apps-script/ViewsRules.gs` and `apps-script/Views.gs`.
- Refresh rewrites `LEANBOT_INVENTORY_VIEW`, `LEANBOT_DEFECTIVES_VIEW`, `LEANBOT_DEPLOYMENT_VIEW`, `TRANSACTION_HISTORY_VIEW`, and `DASHBOARD` from the masters and logs. Materials views still refresh through the Plan 03 stock math. A serial that is in a log and missing from `LEANBOT_MASTER` is appended to `PENDING_SERIAL_REVIEW`. Existing pending rows stay.
- The dashboard sheet is the current inventory. Kit type, version, the three location facts, condition, deployability, and current status narrow the Leanbot counts. A date range does not change those counts. Damaged quantities stay per material and unit.
- `commitMonthlyReport_` appends one original `MONTHLY_SNAPSHOT` for a month and refuses a second original. A corrected report is appended beside it. The Manila deadline is 23:59 on the last calendar day. Recovery generates a missed month after the earliest original and does not walk back before that original. Three failed writes leave no snapshot. The last failure is recorded on `REPORT_HISTORY`.
- Search and `commitExport_` read movement and materials history and do not edit those logs. Master export keeps inactive rows. Inspection history and materials stock reports are refused. Excel and PDF file creation stays behind the named-spreadsheet check and was not called.
- The catalog now has headers for the views, dashboard, and report sheets. `ensureSheetStructure` was not run. Protections were not applied. `site/` was not changed.
- `node tests/views-reports.test.js` passed (106 assertions). The Leanbot and materials suites passed (117 and 70). No live spreadsheet call.

## Decisions Made

None. Completing this work is not a lock.

## Mistakes / Problems

None in the test run.

## Solutions

None.

## Next Actions

- The live spreadsheet does not yet have the new view, dashboard, or report headers. A later structure run has to add them before a refresh can write those tabs. Do not run that until asked.
- Sync, the monthly trigger, a snapshot write, and Drive Excel or PDF files still wait for an explicit yes. Until the headers are on the sheet, a synced post would refresh the views and return a missing-column error after the log write.
- `USER_MASTER` has no contact column, so a failed monthly run is recorded and not emailed. Do not add a contact column until a decision names it.
- Expected return date is still open, so the dashboard has no overdue-borrow alert.
- Section 8 is still open. Export attributes the selected active name and does not check a role.
- `site/` was not changed. Page figures still wait for a message that names a read.

## Related Notes

- [[Plan 04 Views dashboard reports]]
- [[Hub]]
- [[Decision Log]] DEC-2026-12-09-006 and DEC-2026-12-09-007
