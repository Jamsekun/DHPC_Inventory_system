# Session 2026-12-10 page colors forms guide

## Objective

Match the deployability chart to the inventory badge colors, make the sidebar reach the transaction form on a wide screen, merge inspection and repair, and add formatted Excel uploads for register and movement.

## Work Done

- The deployability donut uses green for Deployable, blue for Already Deployed, and red for Not Deployable.
- Hovering a sidebar name or a section heading shows a short description. How to use is a sidebar page of short steps.
- The sidebar column runs the full height of the page. The main column uses the width beside it, so Post Transaction is in that column on a wide screen.
- Inspection and repair are one form. One submit writes the inspection, then the repair. The checking Excel file stays on that form.
- Register and Movement download an Excel file with dropdowns. Uploading it checks the rows first. It posts only when a web app URL and a name are entered. Rows already sent stay sent if a later row is rejected.

## Decisions Made

None. Completing this work is not a lock. DEC-2026-12-09-013 still keeps the one-serial repair form and the checking file. The sheet was not edited. The Apps Script project was not deployed.

## Mistakes / Problems

A hover note stayed on screen after a click and covered the form buttons.

## Solutions

The note shows only while the pointer is on the name, and it sits to the right of the sidebar.

## Next Actions

Publishing the page still waits for an explicit yes. A bulk upload cannot undo rows that were already accepted.

## Related Notes

- [[Decision Log]] DEC-2026-12-09-013
- [[Hub]]
