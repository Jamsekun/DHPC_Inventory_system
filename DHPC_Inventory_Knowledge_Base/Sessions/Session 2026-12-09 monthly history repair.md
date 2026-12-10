# Session 2026-12-09 monthly history repair

## Objective

Lock the monthly CSV, the V1–V3 version list, Sold or Leased N/A, the checking-file repair upload, and the Leanbot History timeline. Build them on the page and in local Apps Script source. Do not deploy, publish, or edit the live sheet.

## Work Done

- Decision log rows DEC-2026-12-09-010 through DEC-2026-12-09-014.
- Monthly Report downloads `dhpc-monthly-report-YYYY-MM.csv` from the labeled sample counts. It does not write `MONTHLY_REPORT` and does not invent a delivery total.
- Registration Version always offers V1, V2, and V3. It does not wait for a kit type and it does not infer a version.
- Sold or Leased offers Sold, Leased, and N/A. Blank is still rejected. `planRegistration_` stores N/A. DEC-2026-12-09-008 is unchanged.
- Leanbot Repairs downloads `leanbot-repair-checking.csv` with the ICA checking columns and no serials from that workbook. A filled file parses as one batch. The page notice names each serial and summary. With no web app URL, the sheet is not written and the sample repairs and history update on the page. `postLeanbotRepairBulk` appends a repair log row and a dated remark for known serials, does not change Version or stock, and holds the whole batch on Fixed/Replaced, a bad version, or an unknown serial. It does not append `PENDING_SERIAL_REVIEW`. The action is in `WebApp.gs` and is not deployed.
- Leanbot History filters by kit type, serial number, and version. A chosen unit shows a vertical timeline. Earlier events are filled marks. The latest event is an open mark.

`node tests/leanbot-posting-rules.test.js` passed (139). `node tests/site-reports.test.js` passed (50). The views and materials suites passed (106 and 70).

## Decisions Made

- [[Decision Log]] DEC-2026-12-09-010
- [[Decision Log]] DEC-2026-12-09-011
- [[Decision Log]] DEC-2026-12-09-012
- [[Decision Log]] DEC-2026-12-09-013
- [[Decision Log]] DEC-2026-12-09-014

## Mistakes / Problems

The first CSV fixture split the humidity column on its comma because the header was not quoted. The template quotes that column. The parser rejects a header that does not match the template.

## Solutions

Quote the template header. The sample upload file quotes the humidity column.

## Next Actions

- Sync and deploy still wait for an explicit yes. Until then a pasted URL is the only sheet post, and `postLeanbotRepairBulk` is not on the live script.
- A checking upload cannot post stock until a decision names Material ID on that file. Section 5.2 still requires Material ID for a stock line.
- Plan 02 Done when and Phase E item 3 were not rewritten. See the review session for the proposed wording.

## Related Notes

- [[Session 2026-12-09 built plans review]]
- [[Hub]]
- [[Plan 02 Leanbot operations]]
- [[Plan 04 Views dashboard reports]]
- [[Leanbot checking workbooks]]
