# Session 2026-12-09 plan 03 review

## Objective

Review [[Plan 03 Materials]] against the accepted [[Decision Log]], blueprint §7 and §5.2, and the repo, and run the posting-rule tests. Read-only review: do not change code, sheet structure, `site/`, [[Hub]], or plan text, and do not open the live spreadsheet.

## Work Done

- Read the accepted [[Decision Log]] rows (`DEC-2026-12-09-001` through `DEC-2026-12-09-009`), [[Hub]] Current build, [[Open Questions]], [[Plan 03 Materials]], blueprint §7, `apps-script/SheetStructure.gs`, `apps-script/MaterialsPosting.gs`, `apps-script/MaterialsPostingRules.gs`, and the material balance helpers in `apps-script/LeanbotPostingRules.gs`.
- Ran `node --test tests/materials-posting-rules.test.js tests/leanbot-posting-rules.test.js`: both suites passed (`70 passed` in `materials-posting-rules.test.js`, `117 passed` in `leanbot-posting-rules.test.js`).
- Checked `SheetStructure.gs` headers and `headersAreComplete` flags for materials sheets:
  - `MATERIALS_MASTER` (`headersAreComplete: true`) matches blueprint §7.2.
  - `MATERIALS_TRANSACTION_LOG` (`headersAreComplete: true`) matches blueprint §7.4.
  - `MATERIAL_CATEGORY_MASTER` (bare sheet with `planNamedValues`), `UOM_MASTER` (`headersAreComplete: false`), `MATERIALS_INPUT` (bare sheet), `MATERIALS_INVENTORY_VIEW` (`headersAreComplete: false`), `LOW_STOCK_VIEW` (`headersAreComplete: false`), and `OUT_OF_STOCK_VIEW` (`headersAreComplete: false`) all match their plan sections.

| finding | file and line | decision or plan section | status |
| --- | --- | --- | --- |
| Status line still says `planned`, while phases A–C are implemented as Apps Script source (not yet synced or run on the live spreadsheet). Proposed wording: `in progress (phases A–C as Apps Script source; not synced or run on the live spreadsheet)`. | `DHPC_Inventory_Knowledge_Base/Delivery Plans/Plan 03 Materials.md` line 3 | Plan 03 status; [[Hub]] Current build | drift |
| `materialMasterErrors_` validates `Location ID` against all of `LOCATION_MASTER`. Because `LOCATION_MASTER` now includes schools as locations as well as the four DHPC places, a school name would pass even though Plan 03 Phase A item 4 says `Location ID` is not an assigned school or a business partner. | `apps-script/MaterialsPostingRules.gs` lines 194–197 | Plan 03 Phase A item 4; [[Hub]] Current build | gap |
| Live spreadsheet has not yet received the new `MATERIALS_INVENTORY_VIEW`, `LOW_STOCK_VIEW`, and `OUT_OF_STOCK_VIEW` headers or had `MaterialsPosting.gs` synced/run; Done when items remain open on the live sheet. | `apps-script/SheetStructure.gs` lines 491–547; `apps-script/MaterialsPosting.gs` | Plan 03 Done when; DEC-2026-12-09-006; DEC-2026-12-09-007 | gap |

Checked and matching, so not rows in the table:

- Phase A: `Material ID` is not generated and uses the existing `MATERIALS_MASTER` key; duplicate or missing IDs are rejected; one fixed UOM per material is enforced against `UOM_MASTER`.
- Phase B: all eight §7.4 transaction types are supported; `postMaterialsTransactions` runs under `runUnderLeanbotLock_` and rechecks balances before appending; negative usable and damaged stock are blocked; bulk lines are all-or-nothing; opening balances sync `Beginning Stock` without double-counting; `fromStorage` transfers deduct usable and add damaged; Leanbot `Fixed` / `Replaced` / `Added` / `Disposed` stock lines match DEC-2026-12-09-009.
- Phase C: `materialStockStatus_` compares usable stock only against minimum stock (`<= 0` is `Out of Stock`, `<= minimum` is `Low Stock`, `> minimum` is `Normal`); `refreshMaterialsCalculated_` refreshes `MATERIALS_MASTER` balances and replaces `MATERIALS_INVENTORY_VIEW`, `LOW_STOCK_VIEW`, and `OUT_OF_STOCK_VIEW` from `MATERIALS_TRANSACTION_LOG`.
- No breaches of `DEC-2026-12-09-001` through `DEC-2026-12-09-009`.

## Decisions Made

None. A review does not lock a rule.

## Mistakes / Problems

None in the test run.

## Solutions

Recorded the status drift and the `Location ID` school-exclusion gap without modifying code or plan text.

## Next Actions

- Update `Plan 03 Materials.md` status line when approved.
- Tighten `materialMasterErrors_` so `MATERIALS_MASTER` `Location ID` rejects school names (allowing only DHPC physical storage places).
- Sync `MaterialsPosting.gs`, `MaterialsPostingRules.gs`, and the three calculated view headers to the named spreadsheet and Apps Script project only after an explicit yes.

## Related Notes

- [[Plan 03 Materials]]
- [[Hub]]
- [[Decision Log]]
- [[Session Index]]
