# Session 2026-12-11 sold or leased on delivery

## Command
The follow-up locked the open question from the `plan_feature` pass.

## Locked
DEC-2026-12-11-002. Delivery is the only movement that changes Sold or Leased. A delivery away from a DHPC place must be Sold or Leased. A delivery back to a DHPC place may omit the school and the partner and may set N/A. The delivery line stores the resulting value on `LEANBOT_MOVEMENT_LOG`.

## Built
Source in `apps-script/LeanbotPostingRules.gs`, `apps-script/LeanbotPosting.gs`, and `apps-script/SheetStructure.gs`. The movement form, upload, and `site/templates/leanbot-movement-template.xlsx` gained the field. Tests cover an N/A kit leaving for Leased, returning to N/A, and a pull-out that cannot change the value.

## Not done
Apps Script was not pushed. The live workbook was not edited.

## Test copy, from Omni
`LEANBOT_MOVEMENT_LOG` column K is `Sold or Leased`, between New Assigned Business Partner and Reference Document. The 20 existing rows moved intact and the new column is blank. `LEANBOT_MOVEMENT_INPUT` then received the nine catalog headers in A1:I1, with `Sold or Leased` in G. Every other row is blank. No dropdowns or protection were added. The live workbook stayed unchanged.

## Omni prompt

Add one header. Do not change any other header, any data row, any dropdown, or any protection.

Test copy workbook `1_WitmGJesheXZXfiRg-BCgirHBBoi-n6B0FJ-j-mxHU`:

- Tab `LEANBOT_MOVEMENT_LOG`. Insert a column named `Sold or Leased` immediately after `New Assigned Business Partner` and before `Reference Document`. Leave every existing cell in place. Leave the new column blank on existing rows.
- Tab `LEANBOT_MOVEMENT_INPUT`. Insert a column named `Sold or Leased` immediately after `New Assigned Business Partner` and before `Reference Document`. Leave every existing cell in place.

Live workbook `1mebwpx8IJ7H_Fmd746NmN_waftwQDGIlMp4DvNzO6Ro`: do not edit it from this prompt. A later message that says make it live can repeat these two header inserts there.
