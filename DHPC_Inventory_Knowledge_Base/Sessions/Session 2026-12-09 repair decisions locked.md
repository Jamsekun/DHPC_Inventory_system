# Session 2026-12-09 repair decisions locked

## Objective

Lock the office-repair return and the Fixed, Replaced, Added, and disposal stock rules.

## Work Done

- Added [[Decision Log]] DEC-2026-12-09-008 and DEC-2026-12-09-009, both accepted.
- Marked the two repair questions in [[Open Questions]] answered and linked those rows.
- Pointed [[Plan 02 Leanbot operations]] and the delivery-plan index at the new ids.
- No change to the spec text, the live spreadsheet, Apps Script, or `docs/NEW Leanbot Inventory.xlsx`.

## Decisions Made

- DEC-2026-12-09-008. A successful office repair returns the Leanbot to its assigned school in the same logged transaction.
- DEC-2026-12-09-009. Fixed leaves stock unchanged. Replaced takes 1 usable and adds 1 damaged. Disposed removes 1 damaged. Added takes 1 usable and leaves damaged stock unchanged.

## Mistakes / Problems

None.

## Solutions

None.

## Next Actions

- `Removed` still has no stock effect. Give it one only when asked.
- Sheet headers and the live spreadsheet still predate these locks. Update them only when a build is asked for.

## Related Notes

- [[Decision Log]]
- [[Open Questions]]
- [[Plan 02 Leanbot operations]]
- [[Plan 03 Materials]]
