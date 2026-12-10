# Session 2026-12-10 component check rows

## Objective

Stop saving a checking upload as one Remarks sentence. Store each part on `INSPECTION_COMPONENT_DETAILS`, and show a short missing or defective list on Leanbot Repairs and Leanbot History.

## Work Done

- `INSPECTION_COMPONENT_DETAILS` gains `Component Name` after `Material ID`. Material ID stays the stock link. A checking row leaves it blank. This is not a new locked decision. DEC-2026-12-09-013 still holds: the checking file does not post stock.
- `commitRepairCheckingBulk_` appends one component row per filled cell. Master Remarks and repair-log Remarks keep the human note. Action Required stays on the repair log. Version, location, overall condition, and stock are unchanged.
- The page reads `INSPECTION_COMPONENT_DETAILS`. A remark that is still a `Part: Word` sentence is shown as the short list until those rows are split. Present parts are a count.
- `node tests/leanbot-posting-rules.test.js` passed, 157 assertions. `node tests/site-reports.test.js` passed, 94 assertions. `node tests/check-page.js` passed. The other three suites passed. Nothing was deployed. The Google Sheet was not edited.

## Decisions Made

None. The Decision Log stays as written.

## Sheet edit for OMNI

Do not run this from the repo. It is for the test copy only, spreadsheet `1_WitmGJesheXZXfiRg-BCgirHBBoi-n6B0FJ-j-mxHU` (DHPC_Inventory_System TEST COPY). Do not open the live spreadsheet.

- On `INSPECTION_COMPONENT_DETAILS`, add the header `Component Name` after `Material ID` if it is missing. Leave the other headers where they are.
- For each `LEANBOT_REPAIR_LOG` and `LEANBOT_MASTER` remark that contains `Component: Word` pairs, append one `INSPECTION_COMPONENT_DETAILS` row per pair. Copy the serial. Copy the repair log's transaction reference when the dated line matches. Leave `Material ID` blank. Map Working, Present, Missing, Not Present, Defective, Not Working, Fixed, Replaced, Added, and N/A with the section 5.2 presence, functionality, and action. Do not write stock rows. Do not change Version, location, or overall condition.
- Replace the checklist in Remarks with only the human text after `Remarks:`, and keep any older note that is not a part list.
- Do not delete rows and do not rename Serial Number.

## Related Notes

- [[Hub]]
- DEC-2026-12-09-013
- DEC-2026-12-09-014
