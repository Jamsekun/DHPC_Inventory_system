# Session 2026-12-15 adaptive materials templates

## Objective

Make the materials download follow the action on the Components and materials form, and the transaction type when that action is Post stock.

## Work Done

- Download materials template builds an `.xlsx` in the browser. Create, Edit record, Deactivate, and each Post stock type get only the columns that form shows. The saved name names that form.
- Upload reads a file with no Action column from those headers. A Receiving file that also has Stock Bucket is refused. A file that still has an Action column keeps the wide-template rules.
- The component template is still `site/templates/component-stock-template.xlsx`. The sheet was not changed. The later publish is [[Session 2026-12-15 adaptive templates publish]].

## Decisions Made

None.

## Related Notes

- [[Hub]]
- [[Session Index]]
- [[Session 2026-12-14 stock form and data architect]]
