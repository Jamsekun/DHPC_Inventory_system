# Session 2026-12-15 post refresh

## Objective

After a successful post, read LEANBOT_MASTER again so Deployability and Overall Condition on the page match the sheet.

## Work Done

- A finished post re-reads the bound spreadsheet and repaints the lists. The serial filter and the open history row stay put.
- A checking-file upload, a single transaction, a saved inspection and repair, and a finished file batch all wait for that read. A multi-row file reads once at the end, including when an earlier batch was already written and a later batch stops.
- The read after a post uses a new request address so the browser does not reuse the list it loaded at the start. Nothing was deployed.

## Decisions Made

None added.

## Related Notes

- [[Hub]]
- DEC-2026-12-09-003
