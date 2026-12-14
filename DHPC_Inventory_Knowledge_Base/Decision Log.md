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
| DEC-2026-12-09-010 | 2026-12-09 | accepted | none | The monthly report the page offers is a CSV download. | The page had no monthly report. The user locked a downloadable .csv. | Plan 04 still generates MONTHLY_SNAPSHOT in Apps Script source. That source is not deployed. The page CSV does not write MONTHLY_REPORT. PDF is not added. Section 14.3 in the plan is unchanged. |
| DEC-2026-12-09-011 | 2026-12-09 | accepted | none | Version is not detected. The registration dropdown offers only V1, V2, and V3, whether or not a kit type is selected. A checking row must say V1, V2, or V3. A blank or other version holds the file. The upload does not change the Version stored on LEANBOT_MASTER. | The Version list was empty until a kit type was chosen. The user locked V1, V2, and V3 only, with no automatic detection. | An inactive version on VERSION_MASTER still blocks a new registration (section 10.1). The serial number stays the text key. |
| DEC-2026-12-09-012 | 2026-12-09 | accepted | none | Sold or Leased may be Sold, Leased, or N/A. N/A is an explicit value for stock that is not sold and not leased, including stock at the DHPC office. A blank value is still rejected and is not inferred from the school or the partner. | The form offered only Sold and Leased. Office stock had no allowed value. | DEC-2026-12-09-008 stays. A Sold kit still uses "Repair will not be attempted again." A Leased kit still uses the take-out rule. The sheet column stays stored text, not a sheet dropdown. |
| DEC-2026-12-09-013 | 2026-12-09 | accepted | none | Leanbot Repairs downloads a CSV in the column shape of the ICA checking workbook, then accepts the filled file. One row is one repair. The batch is all-or-nothing. The page lists every serial it updated. Fixed/Replaced holds the file and does not change stock. The template has no Material ID, so the upload does not post stock. A serial missing from LEANBOT_MASTER holds the sheet write and does not append PENDING_SERIAL_REVIEW. | The repair list had no download, upload, or bulk notice. The user locked that workflow. | The one-serial repair form stays. Inspection history is still not exported. The live spreadsheet and the Apps Script project are not updated by this lock. |
| DEC-2026-12-09-014 | 2026-12-09 | accepted | none | Leanbot History filters by kit type, serial number, and version. Choosing a result shows that unit's dated remarks as a vertical timeline: filled marks for earlier events, an open mark for the latest event, and the date and note beside each mark. | Remarks were dated lines in a sheet cell. The user locked this timeline for the sidebar. | The timeline reads sample events on the page until a sheet read is named. It does not export inspection history. |
| DEC-2026-12-10-001 | 2026-12-10 | accepted | none | Active stock categories are Components and Materials. Components are Leanbot parts, consumed when a repair uses the part, with no unit of measurement. Materials are office materials, consumed, each with one unit. The locked component names are the checking columns. Section 7.3's six names stay as inactive history. | The user locked these two categories and both lists. | DEC-2026-12-09-013 still says the checking file does not post stock. The live spreadsheet in DEC-2026-12-09-006 was not edited by this lock. Section 8 stays open. |
| DEC-2026-12-10-002 | 2026-12-10 | accepted | none | Administrator identity is proven by Apps Script `Session.getActiveUser().getEmail()` matched against a comma-separated `ADMIN_EMAILS` allowlist on protected `SYSTEM_CONFIG`. `Processed By` stays attribution only. Authenticated admins may process post-24h corrections/cancellations, role changes on `USER_MASTER`, and manual monthly report generation. | User delegated closing Section 8 authentication. Google-account email allowlist on `SYSTEM_CONFIG` prevents self-service role escalation. | `USER_MASTER` Access Level / Role is not proof of an administrator. Routine attribution still uses `Processed By`. |
| DEC-2026-12-10-003 | 2026-12-10 | accepted | none | `LEANBOT_MOVEMENT_LOG` includes an optional `Expected Return Date` column for Borrowing movements (blank for other movement types). `planBorrow_` validates the date when supplied and persists it to the log. | User delegated closing the borrow expected-return-date question so Section 6.4 overdue tracking has a home. | Expected return date remains optional. Return movement date/timestamp remains the actual return. |
| DEC-2026-12-11-001 | 2026-12-11 | accepted | none | Whenever this work would update the spreadsheet, write an output prompt for Omni. Omni does the spreadsheet editing. This agent does not. | The user locked this so a spreadsheet change is handed to Omni instead of being made in this chat. | A transaction the Apps Script posts after a later deploy is still the script's write. Regenerating `site/templates` xlsx stays in the repo. `docs/NEW Leanbot Inventory.xlsx` stays unchanged. The live spreadsheet was not opened by this lock. |
| DEC-2026-12-14-001 | 2026-12-14 | accepted | DEC-2026-12-10-001 | A component still has no unit. It is counted on COMPONENT_MASTER On Hand, with Minimum and Active/Inactive. A blank On Hand is not counted. A number, including 0, is. Create, a reasoned adjustment, and deactivate append COMPONENT_STOCK_LOG and do not overwrite it. Deactivate keeps the row. A completed repair that is not a draft and not Inspected decreases On Hand by 1 for Replaced or Added when that quantity is a number. Below zero or Inactive refuses the whole repair. This is not a MATERIALS_TRANSACTION_LOG line. | The user locked the component quantity rule and superseded the point that a component is not a stock line. | The 27 component names, the 19 office materials, and the two categories stay. Office materials still have one unit and still post on MATERIALS_TRANSACTION_LOG. DEC-2026-12-09-009 and DEC-2026-12-09-013 stay. The live spreadsheet was not opened. The test-copy columns are an Omni prompt. |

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

## DEC-2026-12-09-010 Monthly report CSV

- **id:** DEC-2026-12-09-010
- **date:** 2026-12-09
- **status:** accepted
- **supersedes:** none
- **decision:** The monthly report the page offers is a CSV download.
- **why:** The page had no monthly report. The user locked a downloadable .csv.
- **what stays unchanged:** Plan 04 still generates `MONTHLY_SNAPSHOT` in Apps Script source. That source is not deployed. The page CSV does not write `MONTHLY_REPORT`. PDF is not added. Section 14.3 in the plan is unchanged.

## DEC-2026-12-09-011 Version is V1, V2, or V3

- **id:** DEC-2026-12-09-011
- **date:** 2026-12-09
- **status:** accepted
- **supersedes:** none
- **decision:** Version is not detected. The registration dropdown offers only V1, V2, and V3, whether or not a kit type is selected. A checking row must say V1, V2, or V3. A blank or other version holds the file. The upload does not change the Version stored on `LEANBOT_MASTER`.
- **why:** The Version list was empty until a kit type was chosen. The user locked V1, V2, and V3 only, with no automatic detection.
- **what stays unchanged:** An inactive version on `VERSION_MASTER` still blocks a new registration (section 10.1). The serial number stays the text key.

## DEC-2026-12-09-012 Sold, Leased, or N/A

- **id:** DEC-2026-12-09-012
- **date:** 2026-12-09
- **status:** accepted
- **supersedes:** none
- **decision:** Sold or Leased may be Sold, Leased, or N/A. N/A is an explicit value for stock that is not sold and not leased, including stock at the DHPC office. A blank value is still rejected and is not inferred from the school or the partner.
- **why:** The form offered only Sold and Leased. Office stock had no allowed value.
- **what stays unchanged:** DEC-2026-12-09-008 stays. A Sold kit still uses "Repair will not be attempted again." A Leased kit still uses the take-out rule. The sheet column stays stored text, not a sheet dropdown.

## DEC-2026-12-09-013 Checking-file repair upload

- **id:** DEC-2026-12-09-013
- **date:** 2026-12-09
- **status:** accepted
- **supersedes:** none
- **decision:** Leanbot Repairs downloads a CSV in the column shape of the ICA checking workbook, then accepts the filled file. One row is one repair. The batch is all-or-nothing. The page lists every serial it updated. Fixed/Replaced holds the file and does not change stock. The template has no Material ID, so the upload does not post stock. A serial missing from `LEANBOT_MASTER` holds the sheet write and does not append `PENDING_SERIAL_REVIEW`.
- **why:** The repair list had no download, upload, or bulk notice. The user locked that workflow.
- **what stays unchanged:** The one-serial repair form stays. Inspection history is still not exported. The live spreadsheet and the Apps Script project are not updated by this lock.

## DEC-2026-12-09-014 Leanbot History timeline

- **id:** DEC-2026-12-09-014
- **date:** 2026-12-09
- **status:** accepted
- **supersedes:** none
- **decision:** Leanbot History filters by kit type, serial number, and version. Choosing a result shows that unit's dated remarks as a vertical timeline: filled marks for earlier events, an open mark for the latest event, and the date and note beside each mark.
- **why:** Remarks were dated lines in a sheet cell. The user locked this timeline for the sidebar.
- **what stays unchanged:** The timeline reads sample events on the page until a sheet read is named. It does not export inspection history.

## DEC-2026-12-10-001 Components and office materials

- **id:** DEC-2026-12-10-001
- **date:** 2026-12-10
- **status:** accepted
- **supersedes:** none
- **decision:** Active stock categories are Components and Materials. A component is a part of a Leanbot. A repair consumes it. It has no unit of measurement. A material is an office material. It can be consumed and it has one unit of measurement. The locked component names, in checking-column order, are Arduino Nano, Left Servo, Right Servo, RGB LEDs, Ultrasonic Sensor HC-SR04, Stepper Motor Left, Stepper Motor Right, IR Sensors (8x) ITR20001/T, Bluetooth Module HC-05, Color & Gesture Sensor APDS-9960, Sound Sensor MAX4466, Gyro Sensor MPU6050, WiFi Module ESP-01S, Soil Moisture Sensor HW-390, Temperature & Humidity Sensor BME/BMP280 (0x76, A4/A5), Pulse Oximeter MAX30102, OLED Display SSD1306 128×64 I2C, Motion Detector HC-SR501, IOT Extension, Type C Converter, Download Cable, Red Remover, Power Bank, Main Board, Power Meter, Lithium Battery 3.2V, and Power Button. The locked office materials are Masking Tape, Packaging Tape, Double Sided Tape, Ballpen, AIROC 2025 Field Model Kits, AIROC 2026 Field Model Kits, Green Jenga Block, Blue Jenga Block, Dgital Nexus Tarp 4x4 (FT 2024), Number Grid 2x4, Line Follower 2x4, Mars Line Follower 2x4, Terra Protocol Tarp 4x4 (FT 2025), Smart AgricultureTarp 2x4, ACSI + DHPC Banner, Line follow AgricultureTarp 2x4, DHPC Banner, Smart Parking Tarp 2x4, and Brochure DHPC 2025 version.
- **why:** The user locked these two categories and both lists.
- **what stays unchanged:** DEC-2026-12-09-013 still says a checking file does not post stock, because the template has no Material ID. The live spreadsheet in DEC-2026-12-09-006 was not edited by this lock. Section 8 stays open. The serial number stays the text key.

## DEC-2026-12-11-001 Omni edits the spreadsheet

- **id:** DEC-2026-12-11-001
- **date:** 2026-12-11
- **status:** accepted
- **supersedes:** none
- **decision:** Whenever this work would update the spreadsheet, write an output prompt for Omni. Omni does the spreadsheet editing. This agent does not.
- **why:** The user locked this so a spreadsheet change is handed to Omni instead of being made in this chat.
- **what stays unchanged:** A transaction the Apps Script posts after a later deploy is still the script's write. Regenerating `site/templates` xlsx stays in the repo. `docs/NEW Leanbot Inventory.xlsx` stays unchanged. The live spreadsheet was not opened by this lock. The prompt names the workbook, the tab, the headers, and the cell changes, and it says what must stay.

## DEC-2026-12-11-002 Sold or Leased on delivery

- **id:** DEC-2026-12-11-002
- **date:** 2026-12-11
- **status:** accepted
- **supersedes:** none
- **decision:** Delivery is the only movement that changes Sold or Leased. A delivery whose new physical location is not a DHPC place must leave the kit Sold or Leased. An N/A kit needs Sold or Leased on that delivery. A delivery whose new physical location is a DHPC place may omit the school and the business partner, and it may set Sold or Leased back to N/A. A blank value on that office delivery leaves the current value. `LEANBOT_MOVEMENT_LOG` stores the resulting Sold or Leased on the delivery line. Other movement types leave Sold or Leased unchanged, and a value on those types is rejected.
- **why:** The user locked option A: N/A office stock becomes Sold or Leased when it is delivered out, and a delivery back to the office may set N/A. The movement log keeps the change.
- **what stays unchanged:** DEC-2026-12-09-012 stays. Registration still requires Sold, Leased, or N/A, and it is still not inferred from the school or the partner. Transfer, pull-out, and the Sold and Leased repair rules do not change Sold or Leased. The school and the partner stay unless the delivery names a new one. The spreadsheet column is an Omni prompt. This lock does not push Apps Script and does not open either spreadsheet.

## DEC-2026-12-14-001 Component quantity

- **id:** DEC-2026-12-14-001
- **date:** 2026-12-14
- **status:** accepted
- **supersedes:** DEC-2026-12-10-001
- **decision:** A component still has no unit of measurement. It is counted. `COMPONENT_MASTER` stores On Hand, Minimum, and Active/Inactive. A blank On Hand is not counted. A number, including 0, is the counted quantity. Create adds a name and an opening On Hand. An update posts a signed quantity change and requires a reason. A result below zero is refused and nothing is written. Deactivate sets Inactive and keeps the row. Each of those changes appends `COMPONENT_STOCK_LOG`. The log line is not overwritten or deleted. A completed repair that is not a draft and not Inspected decreases On Hand by 1 for each Replaced or Added on that component name when On Hand is a number. Fixed and Disposed do not. If that decrease would go below zero, or the part is Inactive, the whole repair is refused and nothing is written. This quantity is not a `MATERIALS_TRANSACTION_LOG` line.
- **why:** The user locked this rule and superseded the point in DEC-2026-12-10-001 that a component is not a stock line.
- **what stays unchanged:** DEC-2026-12-10-001 still locks the two categories, the 27 component names, and the 19 office materials. Office materials still have one unit and still post on `MATERIALS_TRANSACTION_LOG`. DEC-2026-12-09-009 still moves materials stock when a line names a Material ID. DEC-2026-12-09-013 still says a checking file with no Material ID posts no materials stock. The live spreadsheet was not opened. The test-copy columns are an Omni prompt under DEC-2026-12-11-001. This lock does not push Apps Script.
