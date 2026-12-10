# Session 2026-12-10 register batch

Build command. The prompt named both the page and Apps Script because one batch post needs both. Single-row Register submit stays.

## What changed

- `site/js/submit.js` validates the register file, then posts `registerBatch` once (chunks of 200). The notice shows elapsed time and the added/skipped summary.
- `postLeanbotRegistrationBatch` locks once, reads the serial column once, plans every row in memory, appends the new master rows in one `setValues`, appends the audit rows in one `setValues`, and refreshes views once.
- A five-row sample in `tests/leanbot-posting-rules.test.js` adds three serials, skips a duplicate and an unknown kit, and records one master read and one master write.

## What did not run

GitHub Pages published commit 638dc17. Apps Script was not deployed: clasp has no Google login on this machine, so the web app at the page's /exec URL does not have registerBatch yet. The live spreadsheet was not opened. No decision was locked.
