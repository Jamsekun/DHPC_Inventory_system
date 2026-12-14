# Session 2026-12-14 components and materials transactions

## Objective

Add Post Transaction forms for an office-material stock line and for component quantity create, update, and deactivate.

## Work Done

- Office materials post through the existing `materials` web action into `MATERIALS_TRANSACTION_LOG`. The page sends one line. An earlier line is not overwritten.
- Component quantity is source on `COMPONENT_MASTER`: `On Hand`, `Minimum`, and `Active/Inactive`. Changes append `COMPONENT_STOCK_LOG`. Create refuses a duplicate name. Update refuses a missing reason and a result below zero. Deactivate keeps the row.
- A completed repair that says Replaced or Added decreases a numeric On Hand by 1, including 0, and refuses the whole post if that would go below zero or the part is Inactive. A blank On Hand is left alone. Fixed, Disposed, a draft, and Inspected do not change it. The materials release for a linked Material ID stays.
- DEC-2026-12-10-001 still says a component has no unit and is not a materials stock line. That text was not rewritten. The new quantity rule is an open question.
- Local Node suites passed: materials 100, Leanbot posting 239, site reports 107, views 106, hardening 96. The page was checked in the browser: Materials and Components tabs open, adjustment fields appear only for an adjustment, and both submits start (`Sending materials...`, `Sending componentStock...`) against a non-existent address. Nothing was deployed. The Google Sheet was not opened.

## Decisions Made

None. The component quantity rule is not locked.

## Omni prompt

Do not run this until the workbook is named.

Workbook: test `1_WitmGJesheXZXfiRg-BCgirHBBoi-n6B0FJ-j-mxHU` or live `1mebwpx8IJ7H_Fmd746NmN_waftwQDGIlMp4DvNzO6Ro`. Pick only the one named in that later message.

On `COMPONENT_MASTER`, add headers `On Hand`, `Minimum`, and `Active/Inactive` after `Notes`. Leave every existing name, category, and note. Do not fill `On Hand`.

Add tab `COMPONENT_STOCK_LOG` with these headers and no data rows: Transaction Reference, Line ID, Date, Component Name, Change Type, Quantity Change, Previous On Hand, New On Hand, Processed By, Remarks, System Timestamp.

Do not change `MATERIALS_MASTER`, `MATERIALS_TRANSACTION_LOG`, or any Leanbot tab.

## Related Notes

- [[Hub]]
- [[Open Questions]]
- [[Session Index]]
- DEC-2026-12-10-001
- DEC-2026-12-11-001
