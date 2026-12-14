# Session 2026-12-14 live import prompt

## Objective

Hand Omni a prompt that brings the live spreadsheet up to the test-copy structure and imports `docs/practice-migration-history-updated-reports.xlsx`.

## Work Done

- Compared `docs/DHPC_Inventory_System.xlsx` (live export), `docs/DHPC_Inventory_System TEST COPY.xlsx`, and `docs/practice-migration-history-updated-reports.xlsx`. None of those files was modified. The Google spreadsheet `1mebwpx8IJ7H_Fmd746NmN_waftwQDGIlMp4DvNzO6Ro` was not opened.
- The live export has one Leanbot, `TEST-LB-0001`, materials `MAT-0001` through `MAT-0019`, and no `COMPONENT_STOCK_LOG`. The practice file has 653 Leanbots, 958 movement lines, 204 repair lines, 44 material lines, and 130 monthly rows. The test copy already contains those 653 serials plus 32 sample serials.
- The test movement log dropped `Expected Return Date`. The prompt keeps that column and adds `Sold or Leased` beside it. Practice material ids stay off the live sheet. Live keeps `MAT-0001` and maps imported lines by material name.

## Decisions Made

None added.

## Related Notes

- [[Hub]]
- [[Session 2026-12-11 official data practice]]
- [[Session 2026-12-14 live deploy]]
- DEC-2026-12-11-001
- DEC-2026-12-11-002
- DEC-2026-12-10-003
- DEC-2026-12-14-001
