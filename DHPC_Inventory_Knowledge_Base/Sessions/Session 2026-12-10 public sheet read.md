# Session 2026-12-10 public sheet read

## Objective

The published page showed Google's visualization error: the live spreadsheet is not publicly viewable and requires an OAuth credential. Read `LEANBOT_MASTER` on the test copy first, then point the page read at a workbook that visualization can load.

## Work Done

- Opened `DHPC_Inventory_System TEST COPY` (`1_WitmGJesheXZXfiRg-BCgirHBBoi-n6B0FJ-j-mxHU`), gid 1001, tab `LEANBOT_MASTER`. Sharing is anyone with the link. Row 1 is Serial Number through Updated By. Visible serials include `TEST-LB-0001`, `TEST-LB-7265`, `SAMPLE-LB-001` through `SAMPLE-LB-016`, `000001`, `000000`, and `100010` through `100014`. Serial Number is text.
- An anonymous visualization query for `LEANBOT_MASTER` on that workbook returned status ok.
- `site/js/config.js` on `main` now names that test-copy id for the page read. The notice says test copy. The web app URL in that file is still the live deployment. DEC-2026-12-09-006 is unchanged. The live workbook was not opened. GitHub Pages was published after an explicit yes.
- The Sample label hides after that read replaces the sample lists. A local page load showed the test-copy notice, serials `000000` and `TEST-LB-0001`, and the counts 1 deployable, 8 already deployed, 16 not deployable, and 0 under repair.

## Decisions Made

None.

## Mistakes / Problems

The page read uses Google Visualization. That endpoint refuses the live workbook because it is not publicly viewable. The test copy is the workbook this chat named and the one that query can load.

## Solutions

The page read follows the spreadsheet id in `config.js`. Posts still use the web app URL in the same file, which was not changed.

## Next Actions

- The published page now reads the test copy. A later message can put the live workbook back in `config.js` when that file is publicly viewable, or when the page should read through the web app instead of visualization.
- A later message can put the live workbook back in `config.js` when that file is publicly viewable, or when the page should read through the web app instead of visualization.

## Related Notes

- [[Hub]]
- [[Decision Log]] DEC-2026-12-09-006
