# Session 2026-12-10 wide repair rows

## Objective

Show each Leanbot repair as one wide row, store that same shape, and record the visit place and the outcome.

## Work Done

- `INSPECTION_COMPONENT_DETAILS` is one row per repair. Each of the 27 locked parts is a column. The cell stores the checking word. Code still maps that word to Presence, Functionality, and Action.
- `LEANBOT_REPAIR_LOG` gains Visit Location and Outcome. The checking upload runs the same repair rules as the one-serial form and still posts no stock.
- The checking template requires Outcome and Visit Location, with dropdowns. The register template requires a four-digit Year Arrived.
- Leanbot Repairs shows six columns only: Unit, Date in ↓, Visit location, Status, Check, and the … button. Filters cover status, visit location, and date range. The … button opens a panel with the outcome line and all 27 parts (Component, Presence, Functionality, Action). The part words are no longer shown across the row.
- On the test copy `1_WitmGJesheXZXfiRg-BCgirHBBoi-n6B0FJ-j-mxHU`, the tall TXN-0032 rows were folded into two wide rows, and the repair log gained the two new headers. Older repair rows leave Visit Location and Outcome blank. The live spreadsheet was not opened. The source was later pushed to DHPC_System_Test and the existing test web app was deployed as version 12. The live project was not pushed.

## Decisions Made

None. The Decision Log stays as written.

## Related Notes

- [[Hub]]
- DEC-2026-12-09-008
- DEC-2026-12-09-013
