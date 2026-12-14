# Session 2026-12-14 stock form and data architect

## Objective

Put the data-architect skill on the build, plan, and review path, and give components and materials one transaction screen with material create, edit, and deactivate, templates, and a row card.

## Work Done

- `.cursor/rules/dhpc-inventory.mdc`, `docs/commands/knowledge_base.md`, `build.md`, `plan_feature.md`, and `review.md` now point at `.cursor/skills/data-architect/SKILL.md` for masters, logs, keys, uploads, posting, and calculated stock. A plan still does not implement. A build still stops when the skill and the plan disagree.
- The pages skill no longer says the page must not post. DEC-2026-12-09-003 is unchanged: the sheet is the only record, and the page does not store the transaction.
- One Post Transaction tab, Components and materials. Components still append `COMPONENT_STOCK_LOG`. Materials still append `MATERIALS_TRANSACTION_LOG`. Component name is shown only for Create.
- A material can be created, edited, or deactivated. New ids are text `MAT-0001` and are not reused. The id does not change. The unit cannot change after the first stock line. Deactivate keeps the row and blocks a new stock line. The eight stock types stay, grouped, with one sentence for the selected type.
- Download and upload for both. A file is all or nothing, at most 200 rows, and the same file bytes do not post twice.
- Clicking a component or material opens a card with the current numbers, the transaction, and the numbers that post would change.
- `Active/Inactive` is now a `MATERIALS_MASTER` catalog column. The sheet was not opened. The source was not deployed.

## Decisions Made

None. `MAT-0001` was chosen in this chat. It is not a Decision Log row. The blueprint still does not name the pattern. [[Plan 03 Materials]] records the choice.

## Omni prompt

Do not run this until the workbook is named.

Workbook: test `1_WitmGJesheXZXfiRg-BCgirHBBoi-n6B0FJ-j-mxHU` or live `1mebwpx8IJ7H_Fmd746NmN_waftwQDGIlMp4DvNzO6Ro`. Pick only the one named in that later message.

On `MATERIALS_MASTER`, add the header `Active/Inactive` after `Updated By`. Leave every existing Material ID, name, unit, stock number, and note. Leave `Active/Inactive` blank on those rows. Do not renumber any Material ID. Set the Material ID column to plain text so a new id such as `MAT-0001` stays text.

Do not add data rows. Do not change `MATERIALS_TRANSACTION_LOG`, `COMPONENT_MASTER`, `COMPONENT_STOCK_LOG`, or any Leanbot tab.

## Related Notes

- [[Hub]]
- [[Plan 03 Materials]]
- [[Session Index]]
- DEC-2026-12-10-001
- DEC-2026-12-11-001
- DEC-2026-12-14-001
