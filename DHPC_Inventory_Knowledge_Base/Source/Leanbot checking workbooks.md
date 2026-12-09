# Leanbot checking workbooks

Evidence for repair and checking. This note is a pointer. It does not change the spec.

The files live in [docs/Leanbot_Checking](../../docs/Leanbot_Checking). They stay out of the live inventory. A row here has not posted a transaction to `docs/NEW Leanbot Inventory.xlsx` or to the spreadsheet named in DEC-2026-12-09-006.

Authority stays in [[Plan]] and the [[Decision Log]]. Open points from this evidence are in [[Open Questions]].

## Where the work happened

School workbooks. The user stated that repairs other than the two office files are done in schools.

| File | Sheets | Data rows | What the sheet adds |
| --- | --- | --- | --- |
| `FAS LEANBOT TEST 04-30-2026 (PULL OUT).xlsx` | Sheet1, empty Sheet2 | 10 | Location is a school lab. Inspection Status is `Technical Check`. Component names are the short set. |
| `ICA LEANBOT SY 26-27.xlsx` | 1st Check, 2nd Check, empty 3rd Check | 43 and 43 | Same serials across rounds. 1st Check uses Present/Missing. 2nd Check mixes those with Working, Added, and Fixed/Replaced. Version is V2 or V3. |
| `ICA test Fix Nov 25.xlsx` | Sheet1 | 4 | A fix list on the part-number columns. One serial cell holds two serials joined by "to". |
| `MC Leanbot Nov 24 2026-2027.xlsx` | Sheet1, Checking for AIROC INTL COMPE | 38 and 6 | Part-number columns. Location and Inspection Status are mostly blank. The second sheet is a smaller check for a competition. |
| `MGC Leanbot Test 06-19-2026.xlsx` | Sheet4, Count, Test, Sheet3 | tally, 37, 35, 35 | Four views of one school visit. See below. |
| `MSMS Leanbot 2026-2027.xlsx` | Sheet1, Sheet2 | 38, plus a class-size sheet | `pull out?` and `Note`. Notes name another school (`for ICA`, `for MC`, `for DIS`). Sheet2 is grade, SWRP level, and student counts. |
| `TMTCS - Leanbot Checking (2026-2027).xlsx` | Sheet1 | 6 | Part-number columns. Location and Inspection Status are blank. Remarks say Completed. |
| `VHIS Leanbot Checking.xlsx` | Sheet1 | 12 | `Model` is IOT or Standard. Part-number columns. |

Office workbooks. The user stated these two repairs are done in the office. Every filled location on both repair sheets is `DHPC OFFICE`. The assigned school is absent.

| File | Sheets | Data rows | Inspection Status |
| --- | --- | --- | --- |
| `Leanbot Repair 07-03-2026.xlsx` | Sheet1, defective_2026 | 17, and 16 list rows | `Technical Repair Attempt` on every repair row. `defective_2026` is a serial list labeled Exists or Does Not Exist. |
| `LEANBOT REPAIR MAY 16 2026.xlsx` | Sheet1 | 21 | `Technical Repair Attempt` or `Good for Deployment`. Component names are the short set. Remarks record failed attempts and version. |

## Row shape

A checking row is one Leanbot serial, except the ICA fix row whose serial cell names two serials. Columns to the right are parts. Most sheets also have `Action Required (Auto)` and `Remarks`.

Two part-name families appear:

- Short names: Arduino Brain, one Stepper Motor, Stepper Driver, and generic sensor names. Used by FAS, the May 16 office file, and the MGC Count sheet.
- Part-number names: Arduino Nano, Stepper Motor Left, Stepper Motor Right, and sensor names that include the module code. Used by ICA, the 07-03 office file, MC, TMTCS, VHIS, and the MGC Test sheet.

The same part cell holds the finding and the action. Values seen across the folder:

`Working`, `Not Working`, `Present`, `Missing`, `Not Present`, `Defective`, `Fixed/Replaced`, `Added`, plus the spellings `Fixed/Repair` and `Fixed/Replace`.

Cables, the box, the power bank, and the red remover use that same cell. Box values include `Old`, `Good Condition`, and `Working`.

MGC is the messy case in one file:

- Count is a presence pass (`Present`, `Not Present`, `Checked`) with short part names, plus `Are electronics complete?` as Complete or Incomplete.
- Test is a later pass with kit type `IOT` or `ADVANCED`, version V2 or V3, and the Working / Defective / Fixed/Replaced / Added / Missing set.
- Sheet4 tallies those results and writes the meanings: Working means present and working; Defective means present and not working; Fixed/Replaced means it was defective and is now fixed or replaced; Added means a missing part was put on; Missing means physically absent.
- Sheet3 compares a 2024 delivery list with the 2026 check and marks Present or Not Present. Extra columns on that sheet are scratch space.

## Facts that bear on a repair transaction

- Posting one serial has to update that serial on the inventory. These workbooks are the place the work is written today, and that write stops there.
- School repair and office repair use the same kind of row. The place of the work is the difference named so far. Office rows record `DHPC OFFICE` and leave the school off the row.
- ICA keeps an earlier round on its own sheet. The later round is the picture that should win for that serial. The earlier round is still history.
- Remarks show parts moved from one serial onto another, a V2 kit treated as V3, and a repair attempt that failed. One posted repair can change a second serial.
- MSMS marks a pull-out and a destination school on the checking row. That is a movement written inside a check.
- May 16 uses `Good for Deployment` on a row whose parts are Working, and `Technical Repair Attempt` when the visit did not finish the kit. FAS uses `Technical Check` for a pull-out workbook whose parts are Working.
- Kit type and version show up only on some sheets. ICA has Version. MGC Test has kit type and version. VHIS has Model. The office files put version in Remarks when they record it.
- Section 5.2 now splits a live post into `Fixed`, `Replaced`, and `Added`. `Fixed` leaves stock unchanged. `Replaced` decreases usable stock by 1 and increases damaged stock by 1. `Disposed` decreases that damaged stock by 1. `Added` decreases usable stock by 1 and leaves damaged stock unchanged. A historical cell that only says Fixed/Replaced does not post stock.
- A successful office repair returns the Leanbot to its assigned school in the same logged transaction. Sections 4.2 and 6.3 say this. The office sheets still show DHPC OFFICE as the location written on the historical row.

Read this note before rewriting repair in [[Plan 02 Leanbot operations]] or in sections 5 and 6 of the spec.
