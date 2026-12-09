# Session 2026-12-09 materials posting

## Objective

Implement Plan 03 phases A–C as Apps Script source: materials transactions, stock rules, and low/out-of-stock views.

## Work Done

- Added `apps-script/MaterialsPostingRules.gs` and `apps-script/MaterialsPosting.gs`.
- `postMaterialsTransactions` takes the same script lock as Leanbot posts, validates, rechecks usable and damaged stock, and appends `MATERIALS_TRANSACTION_LOG` plus `AUDIT_LOG`. One reference covers the batch. Any failed line writes nothing.
- Section 7.4 types post into the existing log columns. Stock adjustments store a signed quantity and require a reason. Opening usable stock is also Beginning Stock. When Beginning Stock already matches, the opening line is the audit trail and is not added again. A storeroom unit that becomes damaged writes `Recording newly damaged stock` on Usable and on Damaged. The same type on Damaged alone leaves usable stock unchanged, which is the Leanbot `Replaced` case.
- Material ID is the key already on `MATERIALS_MASTER`. This source does not generate one. The UOM must be on `UOM_MASTER`. Location ID, when set, must be a `LOCATION_MASTER` name. A school that is also a location is allowed. A partner that is not a location is rejected.
- After a successful materials post, and after a Leanbot post that writes stock lines, Current Usable Stock, Damaged Stock, and Stock Status are rewritten from the log. `MATERIALS_INVENTORY_VIEW`, `LOW_STOCK_VIEW`, and `OUT_OF_STOCK_VIEW` are replaced from that calculation. Zero usable is Out of Stock, including when the minimum is zero.
- View headers are the section 7.2 inventory fields and the section 7.6 display fields. `ensureSheetStructure` was not run.
- `node tests/materials-posting-rules.test.js` passed (70 assertions). `node tests/leanbot-posting-rules.test.js` passed (117 assertions). No live spreadsheet call.

## Decisions Made

None. Completing this work is not a lock.

## Mistakes / Problems

None in the test run.

## Solutions

None.

## Next Actions

- The live spreadsheet does not yet have the materials view headers. A later structure run has to add them before a refresh can write those tabs. Do not run that until asked.
- Sync and web-app deploy still wait for an explicit yes. No web app URL is named, so `site/` stays off.
- Sample receive, release, and adjust posts on the named spreadsheet are still blocked.
- Section 9 corrections and cancellations are not in this source. Monthly reports, backup, and migration stay out.

## Related Notes

- [[Plan 03 Materials]]
- [[Hub]]
- [[Decision Log]] DEC-2026-12-09-006 and DEC-2026-12-09-009
