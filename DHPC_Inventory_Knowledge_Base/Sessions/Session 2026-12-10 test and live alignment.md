# Session 2026-12-10 test and live alignment

## Objective

Review the test suite and the live page and Apps Script source against the accepted [[Decision Log]] and the five plans, then align the gaps and the drifts. Do not open the live spreadsheet, do not deploy, and do not push.

`main` and `test` already shared one tree except `site/js/config.js`. That file is the environment switch: live spreadsheet and live web app on `main`, test copy and test web app on `test`.

## Findings

| finding | file and line | decision or plan section | status |
| --- | --- | --- | --- |
| The page read `LEANBOT_MASTER`. `readBoundSheet_` still listed `LEANBOT_INVENTORY_VIEW` and named gid 1023. | `apps-script/WebApp.gs` `readBoundSheet_`; `site/js/sheet-read.js` | [[Hub]] Current build; serial text session | gap |
| Shared page files hardcoded the live web app URL and said "test copy" on both branches. | `site/js/submit.js`; `site/js/data.js`; `site/index.html`; `site/js/sheet-read.js` | DEC-2026-12-09-003; config.js comment | drift |
| The browser checking parser used `DOMParser`. The Node tests used the regex parser. | `site/js/repair-bulk.js` `parseRepairCheckingXlsx` | DEC-2026-12-09-013 | gap |
| The admin rule was tested only as `correctionAccess_`. The cancel path and the catalog columns `Setting` / `Value` were not. | `tests/hardening.test.js`; `apps-script/Hardening.gs` `adminContext_` | DEC-2026-12-10-002 | gap |
| Plan status lines and the earlier Hub paragraphs still said source was unsynced, view headers were missing, protections were unapplied, and section 8 did not prove an administrator. | Plan 01–05 status lines; [[Hub]] Current build; [[Open Questions]] | DEC-2026-12-10-002; DEC-2026-12-10-003 | drift |
| A selected name, including an authenticated administrator, cannot change `Access Level / Role`. | `apps-script/Hardening.gs` `commitMasterDataChange_` | DEC-2026-12-10-002 | breach |
| Sample acceptance, a live Drive backup, and historical migration have not run on the named spreadsheet. | Plan 05 Done when | Plan 05 Phases C–E | gap |

## Work Done

- `readBoundSheet_` now reads `LEANBOT_MASTER`, matching the page.
- The post box and the sheet read use `site/js/config.js` only. A missing config does not fall through to the live web app URL.
- The checking workbook uses one parser in the browser and in Node. A compressed shared-string checking file is covered by `tests/site-reports.test.js`.
- An authenticated admin cancel after 24 hours goes through `commitCancelTransaction_` and reads `ADMIN_EMAILS` from `Setting` and `Value`.
- Plan status lines, the Hub paragraphs that contradicted them, and the answered borrow and correction notes now match the repo.
- `node --test tests/*.test.js`: 5 suites passed (505 assertions). `node tests/check-page.js` passed.

## Decisions Made

None. The role-change refusal stays. DEC-2026-12-10-002 allows an authenticated administrator to change `Access Level / Role`, and the source still refuses. That needs a yes before the behavior changes.

## Next Actions

- Say yes before allowing an authenticated administrator to change `Access Level / Role`.
- Deploy still waits for an explicit yes. `registerBatch` is in the repo and is not assumed to be on the deployed web app.
- Phase C on the named spreadsheet, a Drive backup folder, and historical migration stay gated.

## Related Notes

- [[Hub]]
- [[Open Questions]]
- [[Plan 05 Hardening test migrate]]
- [[Decision Log]]
