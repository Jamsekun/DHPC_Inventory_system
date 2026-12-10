# Plan 02 — Leanbot operations

**Status:** in progress (phases A–D are source in `apps-script/` as of 2026-12-10, including `registerBatch`; the page post box starts from `site/js/config.js`; sample acceptance on the named live spreadsheet is not recorded as passed)  
**Maps to:** blueprint §21 steps 3–4; §§3–6, 9 (Leanbot side), 11 (Leanbot inputs), 17 (locks for Leanbot posts)  
**Target spreadsheet:** `1mebwpx8IJ7H_Fmd746NmN_waftwQDGIlMp4DvNzO6Ro` (DEC-2026-12-09-006)  
**Depends on:** [[Plan 01 Live sheet foundation]] structure on that spreadsheet  
**Apps Script project:** DEC-2026-12-09-007 (`1cdrSbzKN-ZByKOGjESUstH0U3X_bTX2lsVW3QMOAkNNbO6zb-D_kp5lk`)  
**Hard gates:** sync/deploy in that project and naming a web app URL before `site/` Submit posts; no second spreadsheet or second script project.

## Goal

Post Leanbot registration, movements, inspections, and repairs into the named sheet with IDs, validation, audit, and concurrency locks. Wire the four static forms only after a web app URL is named in chat.

## Phases

### Phase A — Posting engine

1. Generate unique transaction references under Apps Script lock.
2. Validate before append; reject unknown serials into `PENDING_SERIAL_REVIEW` (§3.2).
3. Append to logs only; write `AUDIT_LOG` facts §18 names.
4. Record actual submission timestamp and selected `USER_MASTER` display name (not a login).

### Phase B — Registration and masters touch

1. Registration workflow creates `LEANBOT_MASTER` rows; never auto-create from unknown serials.
2. Kit type / version must be active for new registration (§10.1).
3. Registration records Sold or Leased on the kit. Do not infer it from the school or the business partner.
4. Preserve source workbook/sheet/row on pending review when available.

### Phase C — Movements

1. Support all §6.1 movement types on the log, including pull-out (physical location only), transfer (the school may change while the business partner stays), and "Repair will not be attempted again" (Sold kits only). The posting functions cover those types. The page posts them when a web app URL is set. New physical location, new assigned school, and new assigned business partner are dropdowns of the Plan 01 seeded lists.
2. Bulk movement: one shared transaction reference, one line per serial; all-or-nothing.
3. A successful post updates physical location, assigned school, and assigned business partner. Do not write a custodian.
4. A pull-out changes the physical location only. An explicit end of the business partner clears the school and sets the location to a DHPC storage place in that same post. Retirement clears the school and the business partner and leaves the location as it is.
5. Reject a movement that would put a Defective kit into classes. A repair move to the assigned school is allowed while Current Status stays Under Repair.

### Phase D — Inspections and repair

1. Checklist from `KIT_COMPONENT_CONFIG`; incomplete drafts do not overwrite completed results (§5.3).
2. Component lines use the §5.2 fields. `Fixed`, `Replaced`, and `Added` post the §5.2 stock lines on the same transaction reference. The component's Material ID is the link. Do not invent any other linking key.
3. Repair/maintenance movement plus `LEANBOT_REPAIR_LOG` both stay; do not merge without a decision.
4. A failed repair visit stays Under Repair and Defective. It does not mean DHPC has stopped trying.
5. On a Sold kit, only the movement "Repair will not be attempted again" sets Current Status to Deployed and leaves Overall Condition Defective and Deployability Already Deployed. The school, the business partner, and the location stay. DHPC does not replace that serial.
6. On a Leased kit, taking the defective serial out clears its school, sets its location to a DHPC storage place, and leaves it Not Deployable and In Storage. The replacement is a different serial and carries the lease.
7. A successful repair at the assigned school sets Current Status to Deployed and Overall Condition to Functional, leaves Deployability Already Deployed, and leaves the school, the partner, and the location as they are. A successful office repair, done at a DHPC place, does that same status and condition update and, in the same logged transaction, sets the physical location back to the assigned school. The log records the previous location and the new location. A failed office visit leaves the Leanbot at the DHPC place. With no assigned school, the location stays at the DHPC place and a functional kit there is Deployable and In Storage.
8. While a school is assigned, Deployability stays Already Deployed, including during Under Repair. With no school, a functional kit at a DHPC place is Deployable and In Storage. A defective kit with no school is Not Deployable and In Storage, not Under Repair.

### Phase E — Site Submit (gate)

1. Enable Submit only after chat names the spreadsheet (done) and an Apps Script web app URL.
2. Pages still hosts static files only; the sheet remains the only record (DEC-2026-12-09-003).
3. Kit Type, Version, Physical Location, Assigned School, and Assigned Business Partner are dropdowns of the seeded masters. Version lists V1, V2, and V3 whether or not a kit type is selected (DEC-2026-12-09-011). Visit location uses the physical-location list. A leased take-out storage location lists only the four DHPC places. Serial number and remarks stay text.

## Done when

- Sample Leanbot register, move, inspect, and repair posts succeed on the named spreadsheet.
- Duplicate IDs and concurrent double-posts are blocked for these flows.
- Site Submit stays off until the web app URL is named.

## Evidence

School and office checking workbooks are catalogued in [[Leanbot checking workbooks]]. A successful office repair returns the Leanbot to its assigned school in the same logged transaction (DEC-2026-12-09-008). `Fixed`, `Replaced`, and `Added` follow §5.2, including usable and damaged stock (DEC-2026-12-09-009).

## Out of scope

Materials stock math beyond the part-action lines in §5.2 and §7.5, dashboard figures, monthly reports, backup/restore, historical migration, section 8 login mechanism.
