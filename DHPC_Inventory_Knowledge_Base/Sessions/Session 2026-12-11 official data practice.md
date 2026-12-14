# Session 2026-12-11 official data practice

## Objective

Practice migrating `docs/NEW Leanbot Inventory.xlsx` onto the test copy. Stop when a row conflicts.

## Work Done

- Read the official workbook. Left the file unchanged and untracked. Did not open the live spreadsheet `1mebwpx8IJ7H_Fmd746NmN_waftwQDGIlMp4DvNzO6Ro`.
- Read the test copy `LEANBOT_MASTER` (`1_WitmGJesheXZXfiRg-BCgirHBBoi-n6B0FJ-j-mxHU`). It has 42 data rows, ending at row 43 with serial `703291`.
- Leanbot 2025 has 200 serials, all V3, all Unavailable, all Complete, each with a delivery note. Leanbot 2024 has 333 serial keys, including serial `0`, `No serial number`, three blank serial rows, and two identical rows for `909861`. Forty-two serials are on both sheets, and 39 of those disagree. Defectives 2026 has 52 serials and none are on Leanbot 2025. The Blue Table has 17 serials and none are on Leanbot 2025.
- The user chose the union of Leanbot 2025 and Leanbot 2024-only serials, Leanbot 2025 values where both sheets disagree, Sold only on the RAKSO rows, Complete as Functional and Incomplete as Defective, a wait for a delivery-name map, and replacement of the 10 serials already on the test copy.
- Those 10 serials are not in the RAKSO set, so they stay until Sold or Leased is filled. The test copy was not written.
- The practice file was rewritten as the 37 database sheets. `LEANBOT_MASTER` holds the 489 official kits. Sold is filled on the 24 RAKSO rows. The other Sold or Leased cells are blank for the user to set. Location, school, and partner are blank until a name map. The original answers file was open, so the rewrite is `docs/practice-migration-answers-filled.xlsx`. Both files are gitignored. The official workbook was not modified. The test copy was not written.

- Read `docs/DHPC DR until sept 29.pdf` and wrote the history into `docs/practice-migration-history.xlsx` after the user answered the conflicts. 649 master rows, 845 movement lines, 118 repair lines. The open practice file could not be overwritten. The Tower C receipt was not posted. The official inventory file and the test copy were not written.

- February 2026 on `Monthly Leanbot Report` in `docs/NEW Leanbot Inventory.xlsx` is the Available and Complete recount: V2 Standard 7, V3 2024 Standard 11, Advanced 0, IOT 8, V3 2025 Standard 0, V3 2025 IOT 0. January was left as it was. `Monthly Materials Report` repeats the December 2025 actual for January and February. Components found on `Materials Total 2025` are listed separately. The file stays untracked.

## Sheet edit for OMNI

Do not run this from the repo. Test copy only: spreadsheet `1_WitmGJesheXZXfiRg-BCgirHBBoi-n6B0FJ-j-mxHU`. Do not open the live spreadsheet `1mebwpx8IJ7H_Fmd746NmN_waftwQDGIlMp4DvNzO6Ro`. Source file: `docs/practice-migration-history-updated-reports.xlsx`.

The linked gid 1004 is `LOCATION_MASTER`.

- `LEANBOT_MASTER`: keep every `SAMPLE-` and `TEST-` row. Leave `000000`, `000001`, `100010` through `100014`, `11111`, `222222`, `333333`, `444444`, `555555`, `123456`, and `703291`. Replace `377330`, `944714`, `863724`, `756188`, `156300`, `208233`, `872863`, `672863`, `497898`, `882075`, `115972`, `408234`, `821640`, `168975`, and `771238` from the source. Append the other 638 source serials. Serial Number stays text. A blank kit type and a blank Sold or Leased stay blank.
- `LOCATION_MASTER`: keep current names. Add `Optimus Office`, `Mapúa University Intramuros`, `Mapúa University Makati`, `Domuschola International School`, and `ERI Knowledge Tutorial Center` only if missing.
- `PARTNER_MASTER`: keep current rows, including `OITC (OPTIMUS)`. Add those four schools with Partner Kind `School` if missing.
- `MATERIALS_MASTER`: do not add or rename rows. Set Beginning Stock and Current Usable Stock to the December 2025 actual: SAMPLE-MAT-01 = 1, 02 = 4, 03 = 3, 09 = 8, 10 = 5, 11 = 3, 12 = 3, 13 = 1, 14 = 1, 15 = 1, 16 = 1, 17 = 1, 18 = 1, 19 = 55. Leave SAMPLE-MAT-04, 05, 06, 07, and 08.
- `COMPONENT_MASTER`: do not add rows. The 27 names stay.
- Append `LEANBOT_MOVEMENT_LOG` (958 rows), `LEANBOT_REPAIR_LOG` (204 rows), `MONTHLY_REPORT` (130 rows), and `MONTHLY_SNAPSHOT` (130 rows). Expand the grid if needed. Do not paste calculated views. Do not touch `Sheet1`.

## Decisions Made

No new Decision Log row. The choices above are for this practice pass.

## Sheet edit for OMNI

Do not run this from the repo. It is for the test copy only, spreadsheet `1_WitmGJesheXZXfiRg-BCgirHBBoi-n6B0FJ-j-mxHU` (DHPC test copy). Do not open the live spreadsheet `1mebwpx8IJ7H_Fmd746NmN_waftwQDGIlMp4DvNzO6Ro`. Do not edit `docs/NEW Leanbot Inventory.xlsx`.

Tab: `LEANBOT_MASTER`.

Headers, row 1, must stay: Serial Number, Kit Type ID, Kit Type, Version ID, Version, Model, Acquisition Date, Year Arrived, Acquisition Reference, Current Physical Location ID, Assigned School ID, Assigned Business Partner ID, Sold or Leased, Deployability, Current Status, Overall Condition, Latest Completed Inspection Date, Latest Inspection ID, Repair Status, Remarks, Created At, Created By, Updated At, Updated By.

Before writing, set `A44:A67` to plain text. If any of these 24 serials is already in column A, stop and report that serial. Do not append a second row for it.

Append these 24 rows in `A44:T67`. Leave Model, Acquisition Date, Year Arrived, Acquisition Reference, Current Physical Location ID, Assigned School ID, Assigned Business Partner ID, Deployability, Current Status, Latest Completed Inspection Date, Latest Inspection ID, Repair Status, Created At, Created By, Updated At, and Updated By blank.

Kit Type ID and Kit Type are `IoT kit`. Version ID and Version are `V3`. Sold or Leased is `Sold`. Overall Condition is `Functional`.

| Row | Serial Number | Source row on Leanbot 2024 |
| --- | --- | --- |
| 44 | 520668 | 102 |
| 45 | 813244 | 103 |
| 46 | 877789 | 104 |
| 47 | 109316 | 105 |
| 48 | 566802 | 106 |
| 49 | 932832 | 107 |
| 50 | 494552 | 108 |
| 51 | 526405 | 109 |
| 52 | 766950 | 111 |
| 53 | 958504 | 112 |
| 54 | 672789 | 113 |
| 55 | 888697 | 114 |
| 56 | 428176 | 115 |
| 57 | 654752 | 116 |
| 58 | 917502 | 117 |
| 59 | 576722 | 118 |
| 60 | 525480 | 119 |
| 61 | 565118 | 120 |
| 62 | 281000 | 121 |
| 63 | 861665 | 122 |
| 64 | 515844 | 123 |
| 65 | 600784 | 124 |
| 66 | 318429 | 125 |
| 67 | 340378 | 126 |

Remarks for each row: `Source: NEW Leanbot Inventory.xlsx / Leanbot 2024 / row <source row>. Delivered to RAKSO (Sold). Standard leanbot (take 25 pcs only to the new leanbot box that not yet opened).`

What must stay: rows 2–43, the header, every other tab, protections, and `PARTNER_MASTER`. Do not add RAKSO. Do not import serial `0` from Leanbot 2024 row 110. Do not import the other official kits, delivery lines, defectives, or materials.

## Related Notes

- [[Hub]]
- [[Session Index]]
- [[Plan 05 Hardening test migrate]]
- DEC-2026-12-11-001
- DEC-2026-12-09-012
