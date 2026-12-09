# Session 2026-12-09 assignment and repair rules

## Objective

Revise the approved blueprint so a Leanbot keeps a physical location, an assigned school, and a business partner, and so repair follows Sold or Leased.

## Work Done

- Updated [[DHPC_Inventory_Complete_Plan]] sections 3.3, 4.1, 4.2, 6.1, 6.2, 6.3, 13, and 18.
- Removed the single assigned-partner slot and the custodian. Added Assigned School ID, Assigned Business Partner ID, and a Sold or Leased flag stored on the kit.
- Physical location is a dropdown. At a school it may be that school's name. At Alea Residences DHPC Ofc it is a specific place.
- Deployability stays Already Deployed while a school is assigned, including during repair. The old Not Deployable + Under Repair row was replaced.
- A Sold kit becomes Deployed and Defective only when a person posts that repair will not be attempted again. The school, the partner, and the location stay. A Leased defective serial is taken out and replaced by a different serial.
- A Defective kit cannot be put into classes. Repair moves, including a move to the school, stay allowed.
- Aligned the five delivery plans with those rules. Plan 01 records that Phase B headers predate the revision. Plan 02 posts location, school, and business partner, and splits Sold and Leased repair. Plan 04 keeps school, partner, and location as three dashboard facts. Plan 05 does not invent Sold or Leased during migration.
- No [[Decision Log]] row. DEC-2026-12-09-002 was left as written. This revision is not a new lock.
- `apps-script/SheetStructure.gs`, the live spreadsheet, and `docs/NEW Leanbot Inventory.xlsx` were not changed. No seed rows.

## Decisions Made

None. Completing this work is not a lock.

## Mistakes / Problems

None.

## Solutions

None.

## Next Actions

- Lock these rules in the [[Decision Log]] only when asked.
- Update the sheet-structure catalog, then the live headers, only when a build is asked for. The catalog still has one assigned partner and a custodian.
- Phase C seed stays blocked until named seed values are supplied against this revised spec.

## Related Notes

- [[DHPC_Inventory_Complete_Plan]]
- [[Plan 01 Live sheet foundation]]
- [[Decision Log]]
