# Decision Log

Append a row. Never rewrite an accepted row in place. A change is a new row that names the old id under Supersedes.

Ids look like `DEC-YYYY-MM-DD-NNN`. Status `accepted` means the prompt locked the rule. Completing work is not a lock.

Authority sits in [[README]]. The spec is [[Plan]]. Section 8 stays in [[Open Questions]].

| id | date | status | supersedes | decision | why | what stays unchanged |
| --- | --- | --- | --- | --- | --- | --- |
| DEC-2026-12-09-001 | 2026-12-09 | accepted | none | Adopt this workflow. Later chats find the knowledge base by reading the recall file when its prompt matches, then one graphify query against graphify-out/graph.json. | The project needs one retrieval path. Graphify is that path. | The plan remains the spec where this log is silent. AppSheet stays undesigned. The xlsx in docs stays unchanged and untracked. |
| DEC-2026-12-09-002 | 2026-12-09 | accepted | none | Blueprint status is approved. The locked spec is docs/DHPC_Inventory_Complete_Plan.md. Approval does not resolve authentication. The Leanbot serial number stays the text primary key the plan already fixed. | This message approved the blueprint and left section 8 open. | A selected name from USER_MASTER attributes the action and is not a login. Privilege escalation must not be self-service. The authentication mechanism stays unresolved. |
| DEC-2026-12-09-003 | 2026-12-09 | accepted | none | The simple transaction UI is the static site in site/. The Google Sheet remains the only inventory record. GitHub Pages hosts static files and does not store transactions. AppSheet remains undesigned. | The first UI is the four static movement forms, and no live spreadsheet is connected. | Pages does not post a transaction until a later message names the spreadsheet and an Apps Script web app URL. |
| DEC-2026-12-09-004 | 2026-12-09 | accepted | none | Retrieval is graphify query against graphify-out/graph.json, refreshed with graphify update . only. A semantic LLM extract waits for its own decision. | graphify update is AST-only and has no API cost. | Do not add a second search index, a wiki build, or a vector store. Do not run a semantic extract, a community label, or a cluster that calls an LLM until a decision says so. |
| DEC-2026-12-09-005 | 2026-12-09 | accepted | none | Remaining blueprint delivery is five numbered plans with phases, under DHPC_Inventory_Knowledge_Base/Delivery Plans/. | User locked the count at five after plan_feature options. | Spec authority stays in docs/DHPC_Inventory_Complete_Plan.md. Section 8 authentication stays open. |
| DEC-2026-12-09-006 | 2026-12-09 | accepted | none | The live inventory spreadsheet is https://docs.google.com/spreadsheets/d/1mebwpx8IJ7H_Fmd746NmN_waftwQDGIlMp4DvNzO6Ro/edit (id 1mebwpx8IJ7H_Fmd746NmN_waftwQDGIlMp4DvNzO6Ro). All sheet structure and later inventory writes target this file only. | User named this workbook for the delivery plans. | Do not create a second inventory spreadsheet. Leave docs/NEW Leanbot Inventory.xlsx unchanged and untracked. AppSheet stays undesigned. |
| DEC-2026-12-09-007 | 2026-12-09 | accepted | none | The Apps Script project for this inventory is https://script.google.com/u/0/home/projects/1cdrSbzKN-ZByKOGjESUstH0U3X_bTX2lsVW3QMOAkNNbO6zb-D_kp5lk/edit (script id 1cdrSbzKN-ZByKOGjESUstH0U3X_bTX2lsVW3QMOAkNNbO6zb-D_kp5lk). Repo apps-script/ sources target that project only. | User named this Apps Script project. | Deploying the script or publishing a web app still waits for an explicit yes. Do not create a second Apps Script project for inventory. |
| DEC-2026-12-09-008 | 2026-12-09 | accepted | none | A successful office repair returns the Leanbot to its assigned school in the same logged transaction. The school and the business partner stay. The log records the previous physical location and the new location. A failed office visit leaves the Leanbot at the DHPC place. A repair at the assigned school leaves the location as it is. With no assigned school, the location stays at the DHPC place. | User locked the office-return rule written in sections 4.2 and 6.3. | Sold and Leased repair-stop rules stay as written. Section 8 stays open. |
| DEC-2026-12-09-009 | 2026-12-09 | accepted | none | Fixed leaves usable and damaged stock unchanged. Replaced decreases usable stock by 1 and increases damaged stock by 1, because the old part is kept. Disposed decreases that damaged stock by 1 when the old part is thrown away. Added decreases usable stock by 1 and leaves damaged stock unchanged. A historical Fixed/Replaced cell does not post stock until someone classifies it as Fixed or Replaced. A storeroom unit that becomes damaged still transfers from usable to damaged. | User locked the part-action stock rules written in sections 5.2 and 7.5. | Removed has no stock effect. Quantity per Fixed, Replaced, or Added action is 1. Section 8 stays open. The live spreadsheet and Apps Script were not changed by this lock. |

## DEC-2026-12-09-001 Workflow and Graphify

- **id:** DEC-2026-12-09-001
- **date:** 2026-12-09
- **status:** accepted
- **supersedes:** none
- **decision:** Adopt this workflow, including Graphify as the way later chats find the knowledge base.
- **why:** One recall file plus one short query should find the note. The graph does not replace the plan.
- **what stays unchanged:** [[Plan]] stands where the log is silent. AppSheet stays undesigned.

## DEC-2026-12-09-002 Approved blueprint and the Leanbot serial number

- **id:** DEC-2026-12-09-002
- **date:** 2026-12-09
- **status:** accepted
- **supersedes:** none
- **decision:** Blueprint status is approved. Approval of the blueprint does not resolve authentication. The Leanbot serial number stays the text primary key the plan already fixed.
- **why:** The blueprint was approved in the same message that left section 8 open.
- **what stays unchanged:** [[Open Questions]] still holds section 8. Privilege escalation must not be self-service.

## DEC-2026-12-09-003 Static site and the sheet

- **id:** DEC-2026-12-09-003
- **date:** 2026-12-09
- **status:** accepted
- **supersedes:** none
- **decision:** The simple UI is the static site in site/. The Google Sheet remains the only inventory record. Pages does not store transactions. AppSheet remains undesigned.
- **why:** The sheet is the record. The site is static files.
- **what stays unchanged:** No post runs until a later message names the spreadsheet and an Apps Script web app URL.

## DEC-2026-12-09-004 Graphify query only

- **id:** DEC-2026-12-09-004
- **date:** 2026-12-09
- **status:** accepted
- **supersedes:** none
- **decision:** Retrieval is `graphify query` against `graphify-out/graph.json`, refreshed with `graphify update .` only.
- **why:** The update path has no API cost. A semantic extract is a separate lock.
- **what stays unchanged:** A semantic LLM extract waits for its own decision.

## DEC-2026-12-09-005 Five delivery plans

- **id:** DEC-2026-12-09-005
- **date:** 2026-12-09
- **status:** accepted
- **supersedes:** none
- **decision:** Remaining blueprint delivery is five numbered plans with phases under `DHPC_Inventory_Knowledge_Base/Delivery Plans/`.
- **why:** The user locked the count at five after the plan_feature options.
- **what stays unchanged:** Spec authority stays in [[Plan]]. Section 8 stays in [[Open Questions]].

## DEC-2026-12-09-006 Named live spreadsheet

- **id:** DEC-2026-12-09-006
- **date:** 2026-12-09
- **status:** accepted
- **supersedes:** none
- **decision:** The live inventory spreadsheet is `https://docs.google.com/spreadsheets/d/1mebwpx8IJ7H_Fmd746NmN_waftwQDGIlMp4DvNzO6Ro/edit` (id `1mebwpx8IJ7H_Fmd746NmN_waftwQDGIlMp4DvNzO6Ro`). All sheet structure and later inventory writes target this file only.
- **why:** The user named this workbook for the delivery plans.
- **what stays unchanged:** Do not create a second inventory spreadsheet. Leave the docs xlsx unchanged and untracked. AppSheet stays undesigned.

## DEC-2026-12-09-007 Named Apps Script project

- **id:** DEC-2026-12-09-007
- **date:** 2026-12-09
- **status:** accepted
- **supersedes:** none
- **decision:** The Apps Script project for this inventory is `https://script.google.com/u/0/home/projects/1cdrSbzKN-ZByKOGjESUstH0U3X_bTX2lsVW3QMOAkNNbO6zb-D_kp5lk/edit` (script id `1cdrSbzKN-ZByKOGjESUstH0U3X_bTX2lsVW3QMOAkNNbO6zb-D_kp5lk`). Repo `apps-script/` sources target that project only.
- **why:** The user named this Apps Script project.
- **what stays unchanged:** Deploying the script or publishing a web app still waits for an explicit yes. Do not create a second Apps Script project for inventory.

## DEC-2026-12-09-008 Office repair returns to the school

- **id:** DEC-2026-12-09-008
- **date:** 2026-12-09
- **status:** accepted
- **supersedes:** none
- **decision:** A successful office repair returns the Leanbot to its assigned school in the same logged transaction. The school and the business partner stay. The log records the previous physical location and the new location. A failed office visit leaves the Leanbot at the DHPC place. A repair at the assigned school leaves the location as it is. With no assigned school, the location stays at the DHPC place.
- **why:** The user locked the office-return rule written in sections 4.2 and 6.3.
- **what stays unchanged:** Sold and Leased repair-stop rules stay as written. Section 8 stays open.

## DEC-2026-12-09-009 Fixed, Replaced, Added, and disposal

- **id:** DEC-2026-12-09-009
- **date:** 2026-12-09
- **status:** accepted
- **supersedes:** none
- **decision:** `Fixed` leaves usable and damaged stock unchanged. `Replaced` decreases usable stock by 1 and increases damaged stock by 1, because the old part is kept. `Disposed` decreases that damaged stock by 1 when the old part is thrown away. `Added` decreases usable stock by 1 and leaves damaged stock unchanged. A historical Fixed/Replaced cell does not post stock until someone classifies it as Fixed or Replaced. A storeroom unit that becomes damaged still transfers from usable to damaged.
- **why:** The user locked the part-action stock rules written in sections 5.2 and 7.5.
- **what stays unchanged:** `Removed` has no stock effect. Quantity per Fixed, Replaced, or Added action is 1. Section 8 stays open. The live spreadsheet and Apps Script were not changed by this lock.
