# Session 2026-12-09 built plans review

## Objective

Review the built plans against the accepted decision log and the spec. Read-only, except this session note. Do not open the live spreadsheet.

## Work Done

Compared Plans 01–05, [[Hub]] Current build, `apps-script/SheetStructure.gs` sections 4 and 6, and `site/` with DEC-2026-12-09-001 through DEC-2026-12-09-009.

`LEANBOT_MASTER` headers match section 4.1 and `headersAreComplete` is true. `LEANBOT_MOVEMENT_LOG` headers match section 6.2 and `headersAreComplete` is true. Sheets whose plan section does not list columns stay `headersAreComplete: false` with a note. That flag matches the catalog.

| finding | file and line | decision or plan section | status |
| --- | --- | --- | --- |
| The page has no monthly report. Apps Script can build `MONTHLY_REPORT` rows, and that source has not been run. | `site/index.html` had no report section. `apps-script/Views.gs`. Plan 04 Phase C. | Section 14. Plan 04 Done when. | gap |
| Version stays empty until a kit type is chosen, so the open list is only Select... | `site/js/submit.js` refillVersions. `site/index.html` version select. | Plan 02 Phase E item 3. | gap |
| Sold or Leased offers Sold and Leased. The posting rule rejects every other value. Office stock has no allowed value. | `site/index.html` soldOrLeased. `apps-script/LeanbotPostingRules.gs` planRegistration_. | Section 6.3. | gap |
| Leanbot Repairs has a one-serial form and no checking-file download, upload, or bulk notice. | `site/index.html` repairs section and repair form. | Section 5.3 bulk checking. Section 11. | gap |
| The sidebar has no Leanbot History filter or timeline. | `site/index.html` section nav. `site/js/data.js` had no dated remarks. | Section 15.1 view history. | gap |
| Hub says `site/` still does not post. The same Hub section, and the page, post when a web app URL is pasted. No web app URL is locked. | `DHPC_Inventory_Knowledge_Base/Hub.md` Current build. `site/js/submit.js` postAction. | DEC-2026-12-09-003. DEC-2026-12-09-007. Plan 02 Phase E and Done when. | drift |
| Plan 02 Done when still says Site Submit stays off until a web app URL is named. The form is on the page. Proposed wording: "Site Submit posts only when a web app URL is pasted. No URL is locked, and the script is not deployed." The plan text was not edited. | `DHPC_Inventory_Knowledge_Base/Delivery Plans/Plan 02 Leanbot operations.md` Done when. | Plan 02 Phase E. | drift |
| Plan 02 Phase E item 3 says version lists V1, V2, and V3 for the selected kit type. A later lock shows those three with no kit selected. Proposed wording: "Version lists V1, V2, and V3 only and is not detected." The plan text was not edited. | Plan 02 Phase E item 3. | DEC-2026-12-09-011, locked in the same chat after this review. | drift |
| Section 14.3 still says output Google Sheets and PDF. The page report is CSV. The plan sentence was not edited. Sheet snapshot source stays. | `docs/DHPC_Inventory_Complete_Plan.md` section 14.3. | DEC-2026-12-09-010. | drift |

No breach of DEC-2026-12-09-001 through DEC-2026-12-09-009. Sold and Leased repair-stop rules were not rewritten. The live spreadsheet was not opened.

## Decisions Made

None in this review note. The locks are recorded on the decision log by the build that followed, because the same message locked them.

## Mistakes / Problems

Hub Current build contradicted itself on whether the page posts.

## Solutions

Recorded above. The build note applies the in-scope gaps.

## Next Actions

- Name a web app URL before treating a pasted URL as the locked deployment.
- Plan 02 Done when and Phase E item 3 wording above is proposed only.
- Do not deploy, publish Pages, or edit the live sheet until asked.

## Related Notes

- [[Hub]]
- [[Decision Log]]
- [[Plan 02 Leanbot operations]]
- [[Plan 04 Views dashboard reports]]
- [[Session 2026-12-09 monthly history repair]]
