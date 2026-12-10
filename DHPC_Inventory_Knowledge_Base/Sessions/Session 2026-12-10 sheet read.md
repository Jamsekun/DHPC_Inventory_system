# Session 2026-12-10 sheet read

## Objective

Make the page read `LEANBOT_INVENTORY_VIEW` on the test copy, gid 1023.

## Work Done

- Added web app action `sheet` in `apps-script/WebApp.gs`. It reads the spreadsheet the script is bound to and returns Leanbots, materials, and repair rows. It does not write.
- The page calls that action. The deployed test URL does not have it yet, so the page then reads gid 1023, plus the materials, component, movement, and repair tabs, from spreadsheet `1_WitmGJesheXZXfiRg-BCgirHBBoi-n6B0FJ-j-mxHU`.
- A public read of that inventory view returned status ok.

## Decisions Made

None. The live spreadsheet was not opened. The Apps Script project was not deployed.

## Mistakes / Problems

None.

## Solutions

The lists follow the inventory view. Sample rows stay only until that read returns.

## Next Actions

- Deploy the test Apps Script project again before action `sheet` exists on the current `/exec` URL.
- Push `site/` before GitHub Pages shows this read.

## Related Notes

- [[Hub]]
- [[Plan 04 Views dashboard reports]]
