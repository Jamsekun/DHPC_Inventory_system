# Session 2026-12-15 sheet target toggle

## Objective

Add a header switch so this browser can read and post to either the test copy or the live spreadsheet.

## Work Done

- `site/js/config.js` holds both pairs: the test copy with the test web app, and the live spreadsheet with the live web app. Shared page files still do not name either id.
- The header Test / Live switch stores the choice in this browser and points the list read and the post box at that pair. A first visit stays on Live.
- A sheet switch starts a new read. A late response from the previous spreadsheet is ignored.

## Decisions Made

None added.

## Related Notes

- [[Hub]]
- DEC-2026-12-09-003
- DEC-2026-12-09-006
