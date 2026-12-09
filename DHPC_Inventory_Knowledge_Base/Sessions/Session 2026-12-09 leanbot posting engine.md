# Session 2026-12-09 leanbot posting engine

## Objective

Implement Plan 02 phases A–D as Apps Script source: Leanbot registration, movements, inspections, and repairs, with one shared status path.

## Work Done

- Added `apps-script/LeanbotPostingRules.gs` and `apps-script/LeanbotPosting.gs`.
- Public functions: `postLeanbotRegistration`, `postLeanbotMovements`, `postLeanbotInspection`, `postLeanbotRepair`. Each takes a script lock, then validates, then appends. `commitMasterFields_` is the only writer of Deployability and Current Status.
- Registration creates a `LEANBOT_MASTER` row. Sold or Leased must be sent as Sold or Leased. Kit type and version must exist and not be Inactive. An unknown serial on a movement, inspection, or repair appends `PENDING_SERIAL_REVIEW` and does not create a master row.
- Movements cover the nine section 6.1 types. A bulk post uses one transaction reference and writes nothing if any line fails. Pull-out changes location only. Transfer can change the school and keeps the partner unless `endBusinessPartner` is set, in which case the school and partner clear and the location must be a DHPC place. Retirement clears the school and the partner and leaves the location. A Defective kit cannot be delivered or transferred into a school. A repair move to the assigned school stays Under Repair.
- Repair posts both `LEANBOT_MOVEMENT_LOG` and `LEANBOT_REPAIR_LOG`. A failed visit stays Under Repair and Defective while a school is assigned, and stays at the visit place. With no school, a defective kit is Not Deployable and In Storage, not Under Repair. Sold stop-trying sets Deployed, leaves Defective and Already Deployed, and does not move the kit. Leased take-out clears the school and the business partner, sets a DHPC place, and does not create the replacement serial. A successful school repair leaves location, school, and partner. A successful office repair sets the location back to the assigned school and logs the DHPC place as the previous location.
- Inspections read `KIT_COMPONENT_CONFIG`. Drafts append history and do not change the latest completed inspection. Final results update the master. Fixed posts no stock. Replaced posts a usable release and a damaged receipt. Added posts a usable release. Disposed on a Replaced line posts the damaged disposal. The Material ID and the shared transaction reference are the link.
- Catalog headers were added only for facts the blueprint already names: pending source workbook/sheet/row, checklist Kit Type / Version / Material ID / Required, inspection log, repair log, component transaction reference / serial / Material ID, and Active/Inactive on kit type and version. `ensureSheetStructure` was not run.
- `node tests/leanbot-posting-rules.test.js` passed (114 assertions) against an in-memory sheet. No live spreadsheet call.

## Decisions Made

None. Completing this work is not a lock.

## Mistakes / Problems

None in the test run.

## Solutions

None.

## Next Actions

- The live spreadsheet does not yet have the new headers. A later structure run has to add them before inspection, repair-log, checklist, or pending-review posts can succeed. Do not run that until asked.
- Sync and web-app deploy still wait for an explicit yes. No web app URL is named, so phase E and `site/` stay off.
- Sample register, move, inspect, and repair posts on the named spreadsheet are still blocked.
- Checklist rows and materials stock are not seeded, so a finalized inspection that uses Fixed, Replaced, or Added cannot pass the material check until those rows exist.
- Section 9 corrections and cancellations are not in this source. Expected return dates are not a movement-log column. `MATERIALS_MASTER` usable and damaged balances are not rewritten; the part-action lines are the stock record from this post. Stock-adjustment rows block a part-action post instead of being guessed.

## Related Notes

- [[Plan 02 Leanbot operations]]
- [[Hub]]
- [[Decision Log]] DEC-2026-12-09-008 and DEC-2026-12-09-009
