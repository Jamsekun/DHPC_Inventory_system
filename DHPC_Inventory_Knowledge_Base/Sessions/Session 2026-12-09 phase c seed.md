# Session 2026-12-09 phase c seed

## Objective

Write the seed names the user supplied onto the named spreadsheet, and choose the dropdown layout and the extra units.

## Work Done

- The Sheets API accepted these writes on `1mebwpx8IJ7H_Fmd746NmN_waftwQDGIlMp4DvNzO6Ro`:
  - `LOCATION_MASTER` `A1:A5`: Location Name, Black Box A, Black Box B, Brown Box A, James room.
  - `PARTNER_MASTER` `A1:B27`: Partner Name and Partner Kind. 22 schools as School. OITC (OPTIMUS), DHPC (Digital Hub PH Corp), ACSI (Association of Christian School International), and TGSI (The Gifted Solutions Inc.) as Business Partner.
  - `KIT_TYPE_MASTER` `A1:A4`: Standard Kit, Advanced kit, IoT kit.
  - `UOM_MASTER` `A1:A8`: Boxes, pieces, sets, packs, rolls, meters, liters.
  - `USER_MASTER` `A2:D5`: USR-0001 James Balolong Admin Active, USR-0002 Juis Astronomo User Active, USR-0003 Miss Bev Admin Active, USR-0004 Hillard Genovia User Inactive. Created and updated columns left blank. User IDs were written as literal text.
  - `DROPDOWN_OPTIONS` `A1:J10`: one column each for Deployability, Current Status, Overall Condition, Presence, Functionality, Action, Movement Type, Material Transaction Type, Stock Bucket, and Stock Status.
- `VERSION_MASTER` `A1:A4`: Version, V1, V2, V3. The Sheets API returned that updated range. V1, V2, and V3 were not paired to kit types.
- A later read-back did not connect, so these rows were not re-read in this session. Header freeze succeeded for locations, partners, kit types, and dropdowns. User ID column A was set to text. Version and unit header freeze did not return.
- Schools were not copied onto `LOCATION_MASTER`. V1, V2, and V3 were not paired to kit types. Material categories stayed unseeded. Sold or Leased and Active/Inactive are not dropdown columns.
- Catalog headings for those seed tabs are in `apps-script/SheetStructure.gs` with `headersAreComplete` false. The plan still does not list those columns.
- No historical Leanbots or materials stock. Apps Script was not synced. Protections were not applied. `site/` was not changed.

## Decisions Made

None. Completing this work is not a lock. The headings, the five extra units, and the dropdown columns were choices for this seed.

## Mistakes / Problems

Later reads failed with "Not connected" after the writes had returned updated ranges. Version and unit header freeze did not return.

## Solutions

The writes, including versions, had already returned an updated range.

## Next Actions

- Read the seed tabs back when the Sheets connection stays up. Freeze the version and unit header rows if they are still unfrozen.
- Say if each school should also be a physical location, and if each kit type should have V1, V2, and V3.
- Apply live sheet protections only when asked.
- Sync and web-app deploy still wait for an explicit yes.

## Related Notes

- [[Plan 01 Live sheet foundation]]
- [[Hub]]
