# Session 2026-12-10 serial text and register upload

Build command. Target: pages (`site/`).

## What changed

- The Leanbot list reads `LEANBOT_MASTER` on the test copy. `000000` and `000001` are text on that tab. `LEANBOT_INVENTORY_VIEW` still shows `0` and `1` and does not list those serials, so the page no longer uses it for the list.
- Register and movement templates keep Serial Number cells as text, including blank rows, so Excel is less likely to store `000000` as `0`.
- Uploading a workbook Excel has compressed no longer fails while opening the file. The reader follows the zip directory and decompresses without `Response`, which was reporting `Failed to fetch`.

## What did not run

The live spreadsheet in DEC-2026-12-09-006 was not opened. Apps Script was not synced or deployed. GitHub Pages was not published. No decision was locked.
