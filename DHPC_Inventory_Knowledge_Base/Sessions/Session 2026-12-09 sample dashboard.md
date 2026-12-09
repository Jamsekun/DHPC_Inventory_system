# Session 2026-12-09 sample dashboard

## Objective

Redesign `site/` as a static dashboard for inventory and Leanbot repairs. Plain HTML, CSS, and JavaScript. No publish.

## Work Done

- Replaced the four movement forms, `dashboard.html`, and `monthly.html` with one scrolling dashboard: `site/index.html`, `site/css/styles.css`, `site/js/app.js`, `site/js/charts.js`, and `site/js/data.js`.
- Figures, tables, and charts are calculated from `js/data.js`. The file is labeled sample data. Ids start with `SAMPLE-`.
- Nothing on the page posts. GitHub Pages was not turned on. The spreadsheet and Apps Script were not changed.
- Phone layout checked for iPhone 11 (414×896 and landscape), iPhone 11 Pro width 375, a 430-wide phone, and Galaxy S26 (360×780, 780×360, and a short 695×300 landscape). Notch and home-indicator insets keep the header and menu clear of the screen edges.

## Decisions Made

None. Completing this work is not a lock.

Breach, recorded here and left in the decision text: the user directed this replacement after being told Plan 04 and the pages skill forbid invented counts and keep the four forms. DEC-2026-12-09-003 still says the sheet is the only inventory record and the site does not store transactions. [[Plan 04 Views dashboard reports]] still says the pages do not invent counts. Those texts were not rewritten.

## Mistakes / Problems

The first pass of this command would have built sample counts without asking. The stop-and-ask caught it. The user then chose the sample dashboard.

## Solutions

Build only the labeled sample, say on the page that the spreadsheet is not connected, and leave the decision log unchanged.

## Next Actions

- Replace `site/js/data.js` when a read of the named spreadsheet is named.
- Publish GitHub Pages only when asked.

## Related Notes

- [[Plan 04 Views dashboard reports]]
- [[Decision Log]] DEC-2026-12-09-003
- [[Hub]]
