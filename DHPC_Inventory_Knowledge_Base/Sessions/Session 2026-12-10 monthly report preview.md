# Session 2026-12-10 monthly report preview

## Objective

Show a preview of the monthly Leanbot report before the CSV download.

## Work Done

- The Monthly Report section now previews the current sample month. Available and complete means Overall Condition Functional. Defective and incomplete units are counted as left out, which is the rule on the old month-by-month sheet.
- The preview is three figures, a version and kit table, and a bar chart. The CSV includes those same counts.
- Earlier months and delivery totals are not filled in. The page has no saved monthly snapshot.

## Decisions Made

None. Completing this work is not a lock. DEC-2026-12-09-010 still says the download is a CSV.

## Mistakes / Problems

The browser tab could not open the local page. A node stand-in loaded the page and confirmed the December 2026 sentence: 10 Leanbots are available and complete.

## Solutions

The preview uses only figures already on the page.

## Next Actions

A line across months waits until MONTHLY_SNAPSHOT rows exist to read. Do not draw that line from invented history.

## Related Notes

- [[Decision Log]] DEC-2026-12-09-010
- [[Hub]]
