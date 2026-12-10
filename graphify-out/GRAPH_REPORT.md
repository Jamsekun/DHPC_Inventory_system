# Graph Report - DHPC_Inventory_System  (2026-12-10)

## Corpus Check
- 57 files · ~82,290 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 8 file(s) not represented in the graph (top: (none) 3, .mdc 2, .csv 2)

## Summary
- 765 nodes · 1412 edges · 51 communities (42 shown, 9 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 31 edges (avg confidence: 0.89)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `3456a3c7`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- DHPC Inventory System --- Complete Planning Blueprint
- Decision Log.md
- graphify-recall.py
- SheetStructure.gs
- Phases
- 19. Proposed complete sheet inventory
- ViewsRules.gs
- MaterialsPostingRules.gs
- grill-me
- Decision Log
- Phases
- app.js
- LeanbotPostingRules.gs
- pages-transactions/SKILL.md
- repo-safety/SKILL.md
- site/README.md
- Phases
- appsscript.json
- charts.js
- LeanbotPosting.gs
- 7. Materials inventory
- site-reports.test.js
- 14. Monthly reports
- 6. Leanbot movements, locations and partners
- 10. Master-data governance
- 3. Leanbot identity and migration
- 4. Leanbot master data
- 5. Leanbot inspections and checklist configuration
- 8. User management and permissions
- 15. Transaction search and export
- 9. Corrections and cancellations
- MaterialsPosting.gs
- WebApp.gs
- submit.js
- Views.gs
- repair-bulk.js
- Hardening.gs
- pages.yml
- HardeningRules.gs
- sheet-template.js
- monthly-report.js
- sheet-read.js
- write-templates.js
- views-reports.test.js
- leanbot-posting-rules.test.js
- materials-posting-rules.test.js
- deflatedSheet

## God Nodes (most connected - your core abstractions)
1. `DHPC Inventory System --- Complete Planning Blueprint` - 22 edges
2. `failPlan_()` - 18 edges
3. `renderRepairs()` - 18 edges
4. `bind()` - 17 edges
5. `Decision Log` - 17 edges
6. `el()` - 16 edges
7. `renderInventory()` - 16 edges
8. `renderLeanbots()` - 15 edges
9. `movementRecord_()` - 13 edges
10. `locationError_()` - 13 edges

## Surprising Connections (you probably didn't know these)
- `Where a borrow stores its expected return date` --references--> `planBorrow_()`  [INFERRED]
  DHPC_Inventory_Knowledge_Base/Open Questions.md → apps-script/LeanbotPostingRules.gs
- `Current build` --references--> `migrateHistoricalInventory()`  [INFERRED]
  DHPC_Inventory_Knowledge_Base/Hub.md → apps-script/Hardening.gs
- `Decision Log` --references--> `planBorrow_()`  [INFERRED]
  DHPC_Inventory_Knowledge_Base/Decision Log.md → apps-script/LeanbotPostingRules.gs
- `sheet-structure` --references--> `ensureSheetStructure()`  [INFERRED]
  .cursor/skills/sheet-structure/SKILL.md → apps-script/SheetStructure.gs
- `Phase B catalog revision — done in the repo 2026-12-09` --references--> `ensureSheetStructure()`  [INFERRED]
  DHPC_Inventory_Knowledge_Base/Delivery Plans/Plan 01 Live sheet foundation.md → apps-script/SheetStructure.gs

## Import Cycles
- None detected.

## Communities (51 total, 9 thin omitted)

### Community 0 - "DHPC Inventory System --- Complete Planning Blueprint"
Cohesion: 0.18
Nodes (11): 11. Input interfaces and menus, 12. Automated views, 13. Dashboard, 16. Backup and recovery, 17. Availability and concurrency, 18. System audit and configuration sheets, 1. Project goals, 20. Development principles and acceptance requirements (+3 more)

### Community 1 - "Decision Log.md"
Cohesion: 0.07
Nodes (30): Backlog, Done when, Goal, Out of scope, Phase A — Master and reference, Phase B — Transactions, Phase C — Stock status and views, Phases (+22 more)

### Community 2 - "graphify-recall.py"
Cohesion: 0.17
Nodes (12): emit(), finish(), first_seed(), log(), main(), parse_graph(), pick_note(), rel_source() (+4 more)

### Community 3 - "SheetStructure.gs"
Cohesion: 0.10
Nodes (17): Later, when you ask, Sheet structure, applyFixedTextFormats_(), ensureSheetStructure(), writeHeaderRow_(), sheet-structure, Done when, Goal (+9 more)

### Community 4 - "Phases"
Cohesion: 0.18
Nodes (11): Done when, Evidence, Goal, Out of scope, Phase A — Posting engine, Phase B — Registration and masters touch, Phase C — Movements, Phase D — Inspections and repair (+3 more)

### Community 5 - "19. Proposed complete sheet inventory"
Cohesion: 0.29
Nodes (7): 19. Proposed complete sheet inventory, Automated views, Input interfaces, Master data, Reports, System, Transaction database

### Community 6 - "ViewsRules.gs"
Cohesion: 0.10
Nodes (40): blankRow_(), buildMonthlyReport_(), chartSeries_(), componentDefectCounts_(), copyColumns_(), countBy_(), countRows_(), dashboardRows_() (+32 more)

### Community 7 - "MaterialsPostingRules.gs"
Cohesion: 0.22
Nodes (15): adjustmentRows_(), fixedBucketForType_(), materialLogRows_(), materialMasterErrors_(), materialMastersById_(), materialQuantity_(), materialRemarks_(), materialRowShell_() (+7 more)

### Community 8 - "grill-me"
Cohesion: 0.09
Nodes (22): 1. Establish the Objective, 1. Verdict, 2. Challenge Assumptions, 2. What You Got Right, 3. Blind Spots, 3. Pressure-Test the Design, 4. Challenge Real-World Scenarios, 4. Recommended Approach (+14 more)

### Community 9 - "Decision Log"
Cohesion: 0.12
Nodes (16): DEC-2026-12-09-001 Workflow and Graphify, DEC-2026-12-09-002 Approved blueprint and the Leanbot serial number, DEC-2026-12-09-003 Static site and the sheet, DEC-2026-12-09-004 Graphify query only, DEC-2026-12-09-005 Five delivery plans, DEC-2026-12-09-006 Named live spreadsheet, DEC-2026-12-09-007 Named Apps Script project, DEC-2026-12-09-008 Office repair returns to the school (+8 more)

### Community 10 - "Phases"
Cohesion: 0.20
Nodes (10): Done when, Goal, Out of scope, Phase A — Corrections and cancellations, Phase B — Concurrency and backup, Phase C — Sample acceptance, Phase D — Historical migration (gate), Phase E — Reconcile (+2 more)

### Community 11 - "app.js"
Cohesion: 0.10
Nodes (56): applyCheckingUpdates(), bind(), cell(), chartPayload(), countPhrase(), describeCharts(), downloadText(), el() (+48 more)

### Community 12 - "LeanbotPostingRules.gs"
Cohesion: 0.12
Nodes (46): applyStoredMaterialTx_(), assignmentError_(), auditText_(), checklistForKit_(), commitMasterFields_(), deriveLeanbotStanding_(), failPlan_(), findActiveKit_() (+38 more)

### Community 16 - "Phases"
Cohesion: 0.22
Nodes (9): Done when, Goal, Out of scope, Phase A — Automated views, Phase B — Dashboard, Phase C — Monthly reports, Phase D — Search and export, Phases (+1 more)

### Community 18 - "appsscript.json"
Cohesion: 0.25
Nodes (7): dependencies, exceptionLogging, runtimeVersion, timeZone, webapp, access, executeAs

### Community 19 - "charts.js"
Cohesion: 0.38
Nodes (9): axis(), canvas(), deployabilityColor(), destroy(), legend(), motion(), palette(), render() (+1 more)

### Community 20 - "LeanbotPosting.gs"
Cohesion: 0.11
Nodes (44): migrateHistoricalInventory(), activeNameMap_(), auditRows_(), beginLeanbotCommit_(), blankMaster_(), buildLeanbotContext_(), commitLeanbotInspection_(), commitLeanbotMovements_() (+36 more)

### Community 21 - "7. Materials inventory"
Cohesion: 0.29
Nodes (7): 7.1 Scope, 7.2 `MATERIALS_MASTER` fields, 7.3 Material categories, 7.4 Materials transaction log, 7.5 Stock calculations and rules, 7.6 Low-stock logic, 7. Materials inventory

### Community 23 - "14. Monthly reports"
Cohesion: 0.40
Nodes (5): 14.1 Contents, 14.2 Charts, 14.3 Schedule and delivery, 14.4 Suggested report sheets, 14. Monthly reports

### Community 24 - "6. Leanbot movements, locations and partners"
Cohesion: 0.40
Nodes (5): 6.1 Supported movement types, 6.2 Movement log, 6.3 Separate location concepts, 6.4 Borrowing, 6. Leanbot movements, locations and partners

### Community 25 - "10. Master-data governance"
Cohesion: 0.50
Nodes (4): 10.1 Kit Types and Versions, 10.2 Master data access and changes, 10.3 Deletion, deactivation and correction, 10. Master-data governance

### Community 26 - "3. Leanbot identity and migration"
Cohesion: 0.50
Nodes (4): 3.1 Primary key, 3.2 Unknown serial numbers, 3.3 Historical migration, 3. Leanbot identity and migration

### Community 27 - "4. Leanbot master data"
Cohesion: 0.50
Nodes (4): 4.1 Proposed `LEANBOT_MASTER` fields, 4.2 Deployability and Current Status are separate fields, 4.3 Overall condition, 4. Leanbot master data

### Community 29 - "5. Leanbot inspections and checklist configuration"
Cohesion: 0.50
Nodes (4): 5.1 Checklist configuration, 5.2 Component-level inspection fields, 5.3 Inspection history, 5. Leanbot inspections and checklist configuration

### Community 30 - "8. User management and permissions"
Cohesion: 0.50
Nodes (4): 8.1 User IDs, 8.2 User attribution and authentication, 8.3 Permissions selected, 8. User management and permissions

### Community 31 - "15. Transaction search and export"
Cohesion: 0.67
Nodes (3): 15.1 Advanced search, 15.2 Export decisions, 15. Transaction search and export

### Community 32 - "9. Corrections and cancellations"
Cohesion: 0.67
Nodes (3): 9.1 Corrections, 9.2 Cancellations, 9. Corrections and cancellations

### Community 33 - "MaterialsPosting.gs"
Cohesion: 0.60
Nodes (5): commitMaterialsTransactions_(), findMaterialRow_(), postMaterialsTransactions(), refreshMaterialsCalculated_(), refreshMaterialsStock()

### Community 34 - "WebApp.gs"
Cohesion: 0.36
Nodes (8): doGet(), doPost(), handleWebAppPostRaw_(), jsonOutput_(), readBoundSheet_(), cellText_(), table_(), routeWebAppPost_()

### Community 35 - "submit.js"
Cohesion: 0.21
Nodes (17): batchSummary(), bindUpload(), errorText(), fillNamed(), fillSelect(), formatDuration(), hideBulk(), postAction() (+9 more)

### Community 36 - "Views.gs"
Cohesion: 0.17
Nodes (26): attachMonthlyCharts_(), cancelledReferences_(), commitExport_(), commitMonthlyReport_(), exportMasterData(), exportMonthlyReportPdf(), exportTransactionHistory(), exportWorkbook_() (+18 more)

### Community 37 - "repair-bulk.js"
Cohesion: 0.11
Nodes (35): bytesOf(), checkingSheetXml(), columnLetter(), concatBytes(), concatChunks(), crc32(), csvEscape(), entryBytes() (+27 more)

### Community 38 - "Hardening.gs"
Cohesion: 0.14
Nodes (28): adminContext_(), auditValues_(), cancelLeanbotTransaction(), changeMasterData(), checklistKey_(), commitCancelTransaction_(), commitCorrectTransaction_(), commitInventoryBackup_() (+20 more)

### Community 39 - "pages.yml"
Cohesion: 0.08
Nodes (24): concurrency, cancel-in-progress, group, environment, runs-on, steps, name, url (+16 more)

### Community 40 - "HardeningRules.gs"
Cohesion: 0.15
Nodes (16): correctionAccess_(), flagHistoricalConflicts_(), isAuthenticatedAdmin_(), laterActivity_(), mapHistoricalWords_(), masterNameClash_(), normalizeMasterName_(), rowTimeMs_() (+8 more)

### Community 41 - "sheet-template.js"
Cohesion: 0.13
Nodes (30): bytesOf(), columnIndex(), columnLetter(), columnWidths(), concatBytes(), concatChunks(), crc32(), dataSheetXml() (+22 more)

### Community 42 - "monthly-report.js"
Cohesion: 0.46
Nodes (7): buildMonthlyReportCsv(), add(), csvEscape(), filename(), monthKey(), pad(), previewMonthlyReport()

### Community 43 - "sheet-read.js"
Cohesion: 0.48
Nodes (5): cellText(), loadFromSheet(), loadGviz(), objectsFromTable(), pageShape()

### Community 44 - "write-templates.js"
Cohesion: 0.13
Nodes (15): columnLetter(), ExcelJS, fs, KITS, LOCATIONS, main(), MOVEMENTS, OUT (+7 more)

### Community 45 - "views-reports.test.js"
Cohesion: 0.24
Nodes (4): metric(), one(), rows(), where()

### Community 47 - "leanbot-posting-rules.test.js"
Cohesion: 0.32
Nodes (3): assert(), putMaster(), register()

### Community 49 - "materials-posting-rules.test.js"
Cohesion: 0.32
Nodes (3): material(), rows(), viewIds()

## Knowledge Gaps
- **9 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Current build` connect `LeanbotPosting.gs` to `WebApp.gs`?**
  _High betweenness centrality (0.078) - this node is a cross-community bridge._
- **Are the 3 inferred relationships involving `bind()` (e.g. with `hideTip()` and `show()`) actually correct?**
  _`bind()` has 3 INFERRED edges - model-reasoned connections that need verification._
- **Should `Decision Log.md` be split into smaller, more focused modules?**
  _Cohesion score 0.06938775510204082 - nodes in this community are weakly interconnected._
- **Why does `Hub` connect `LeanbotPosting.gs` to `Decision Log.md`?**
  _High betweenness centrality (0.072) - this node is a cross-community bridge._
- **Should `SheetStructure.gs` be split into smaller, more focused modules?**
  _Cohesion score 0.09782608695652174 - nodes in this community are weakly interconnected._
- **Why does `DHPC Inventory System --- Complete Planning Blueprint` connect `DHPC Inventory System --- Complete Planning Blueprint` to `9. Corrections and cancellations`, `Decision Log.md`, `19. Proposed complete sheet inventory`, `7. Materials inventory`, `14. Monthly reports`, `6. Leanbot movements, locations and partners`, `10. Master-data governance`, `3. Leanbot identity and migration`, `4. Leanbot master data`, `5. Leanbot inspections and checklist configuration`, `8. User management and permissions`, `15. Transaction search and export`?**
  _High betweenness centrality (0.062) - this node is a cross-community bridge._
- **Should `ViewsRules.gs` be split into smaller, more focused modules?**
  _Cohesion score 0.1026827012025902 - nodes in this community are weakly interconnected._