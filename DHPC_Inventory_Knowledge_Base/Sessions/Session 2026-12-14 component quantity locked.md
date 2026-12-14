# Session 2026-12-14 component quantity locked

## Objective

Lock the component quantity rule, superseding the point in DEC-2026-12-10-001 that a component is not a stock line, and name the test copy for the sheet headers.

## Work Done

- Added DEC-2026-12-14-001. The earlier decision text was not rewritten.
- Marked the component On Hand question answered.
- Catalog notes on `COMPONENT_MASTER` and `COMPONENT_STOCK_LOG` now cite the lock.
- The test-copy headers are the Omni prompt below. The spreadsheet was not opened. The live spreadsheet was not opened. Apps Script was not pushed.

## Decisions Made

DEC-2026-12-14-001 is locked. A component still has no unit. It is counted on `COMPONENT_MASTER` and `COMPONENT_STOCK_LOG`, not on `MATERIALS_TRANSACTION_LOG`.

## Omni prompt

Workbook: test copy `1_WitmGJesheXZXfiRg-BCgirHBBoi-n6B0FJ-j-mxHU` (https://docs.google.com/spreadsheets/d/1_WitmGJesheXZXfiRg-BCgirHBBoi-n6B0FJ-j-mxHU/edit). Do not open the live workbook `1mebwpx8IJ7H_Fmd746NmN_waftwQDGIlMp4DvNzO6Ro`.

On `COMPONENT_MASTER`, add headers `On Hand`, `Minimum`, and `Active/Inactive` after `Notes`. Leave every existing name, category, and note. Do not fill `On Hand`.

Add tab `COMPONENT_STOCK_LOG` with these headers and no data rows: Transaction Reference, Line ID, Date, Component Name, Change Type, Quantity Change, Previous On Hand, New On Hand, Processed By, Remarks, System Timestamp.

Do not change `MATERIALS_MASTER`, `MATERIALS_TRANSACTION_LOG`, or any Leanbot tab.

## Related Notes

- [[Decision Log]] DEC-2026-12-14-001
- [[Decision Log]] DEC-2026-12-10-001
- [[Decision Log]] DEC-2026-12-11-001
- [[Open Questions]]
- [[Hub]]
